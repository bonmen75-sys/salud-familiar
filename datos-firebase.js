/* Salud Familiar — © Bonmen Systems. Todos los derechos reservados.
 * Prohibida su copia, modificación o distribución sin autorización por escrito de Bonmen Systems.
 *
 * Capa de datos con Firebase (misma estructura que la app Android).
 * Permisos:
 *  - Administrador (quien crea el grupo, o quien entra con el código de administrador): ve y edita todo.
 *  - Familiar (entra con el código personal de su perfil): solo ve y edita lo suyo.
 *    Cada registro guarda en "cuentas" quién puede verlo; las reglas de Firestore lo hacen cumplir.
 */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, signOut, updateProfile
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, collection, getDoc, getDocs, setDoc, deleteDoc, updateDoc, onSnapshot, writeBatch,
  arrayUnion, arrayRemove, deleteField, query, where, orderBy, Bytes
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const TAM_PARTE = 700000;
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const COLECCIONES_PERSONALES = ['citas', 'medicamentos', 'mediciones', 'documentos', 'tomas'];

export function crearDatos(config) {
  const app = initializeApp(config);
  const auth = getAuth(app);
  let db;
  try {
    db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch (e) {
    db = initializeFirestore(app, {});
  }
  const fam = (fid) => doc(db, 'familias', fid);
  const col = (fid, c) => collection(db, 'familias', fid, c);
  const fallo = (e) => console.warn('No se guardó (se reintentará al tener internet):', e);

  async function codigoLibre() {
    const gen = () => Array.from({ length: 6 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]).join('');
    let c = gen();
    for (let i = 0; i < 5; i++) {
      if (!(await getDoc(doc(db, 'codigos', c))).exists()) break;
      c = gen();
    }
    return c;
  }

  return {
    alCambiarUsuario(cb) {
      return onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email, nombre: u.displayName || '' } : null));
    },
    async entrar(email, clave) { await signInWithEmailAndPassword(auth, email.trim(), clave); },
    async registrar(nombre, email, clave) {
      const r = await createUserWithEmailAndPassword(auth, email.trim(), clave);
      await updateProfile(r.user, { displayName: nombre.trim() });
      await setDoc(doc(db, 'usuarios', r.user.uid), { nombre: nombre.trim(), email: email.trim() }, { merge: true });
    },
    async recuperar(email) { await sendPasswordResetEmail(auth, email.trim()); },
    async salir() { await signOut(auth); },

    async leerUsuario(uid) {
      const s = await getDoc(doc(db, 'usuarios', uid));
      return s.exists() ? s.data() : {};
    },

    /** Crea el grupo; quien lo crea es administrador. */
    async crearFamilia(uid, email, nombreFamilia, nombrePerfil) {
      const codigo = await codigoLibre();
      const ref = doc(collection(db, 'familias'));
      const b = writeBatch(db);
      b.set(ref, { nombre: nombreFamilia.trim(), codigo, miembros: [uid], admins: [uid], creador: uid });
      b.set(doc(db, 'codigos', codigo), { familiaId: ref.id, tipo: 'admin' });
      b.set(doc(db, 'usuarios', uid), { familiaId: ref.id }, { merge: true });
      await b.commit();
      setDoc(doc(col(ref.id, 'perfiles')), {
        nombre: nombrePerfil, parentesco: 'Yo', color: '#0B5FA5', cuentas: [uid], cuentasInfo: { [uid]: email || '' }
      }).catch(fallo);
      return ref.id;
    },

    /** Código personal: liga la cuenta al perfil. Código de administrador: acceso total. */
    async unirse(uid, email, codigoTexto) {
      const codigo = codigoTexto.trim().toUpperCase();
      const c = await getDoc(doc(db, 'codigos', codigo));
      if (!c.exists()) throw new Error('Código no válido');
      const { familiaId: fid, perfilId, tipo } = c.data();
      const b = writeBatch(db);
      if (tipo === 'perfil' && perfilId) {
        b.update(fam(fid), { miembros: arrayUnion(uid) });
        b.update(doc(col(fid, 'perfiles'), perfilId), { cuentas: arrayUnion(uid), [`cuentasInfo.${uid}`]: email || '' });
      } else {
        b.update(fam(fid), { miembros: arrayUnion(uid), admins: arrayUnion(uid) });
      }
      b.set(doc(db, 'usuarios', uid), { familiaId: fid }, { merge: true });
      await b.commit();
      return fid;
    },

    async salirFamilia(uid, fid) {
      await updateDoc(fam(fid), { miembros: arrayRemove(uid), admins: arrayRemove(uid) });
      await setDoc(doc(db, 'usuarios', uid), { familiaId: '' }, { merge: true });
    },

    /** Solo administrador: genera (o reemplaza) el código personal de un familiar. */
    async codigoPerfil(fid, perfilId, anterior) {
      const codigo = await codigoLibre();
      const b = writeBatch(db);
      b.set(doc(db, 'codigos', codigo), { familiaId: fid, perfilId, tipo: 'perfil' });
      b.update(doc(col(fid, 'perfiles'), perfilId), { codigo });
      if (anterior) b.delete(doc(db, 'codigos', anterior));
      await b.commit();
      return codigo;
    },

    /** Solo administrador: quita el acceso de una cuenta a un perfil. */
    quitarCuenta(fid, perfilId, uid) {
      updateDoc(doc(col(fid, 'perfiles'), perfilId), { cuentas: arrayRemove(uid), [`cuentasInfo.${uid}`]: deleteField() }).catch(fallo);
    },

    /** Escucha la familia; según el rol escucha todo (admin) o solo lo suyo (familiar). */
    escuchar(fid, uid, alCambiar, alError) {
      let rol = null;
      let quitarDatos = [];
      const detenerDatos = () => { quitarDatos.forEach((q) => q()); quitarDatos = []; };
      const conRol = (esAdmin) => {
        detenerDatos();
        const propio = (c) => esAdmin ? col(fid, c) : query(col(fid, c), where('cuentas', 'array-contains', uid));
        quitarDatos.push(onSnapshot(col(fid, 'medicos'), (s) => alCambiar('medicos', s.docs.map((d) => ({ ...d.data(), id: d.id }))), alError));
        for (const c of ['perfiles', 'citas', 'medicamentos', 'mediciones', 'documentos']) {
          quitarDatos.push(onSnapshot(propio(c), (s) => alCambiar(c, s.docs.map((d) => ({ ...d.data(), id: d.id }))), alError));
        }
        const desde = Date.now() - 30 * 864e5;
        const qTomas = esAdmin ? query(col(fid, 'tomas'), where('registrada', '>=', desde)) : propio('tomas');
        quitarDatos.push(onSnapshot(qTomas, (s) => alCambiar('tomas', s.docs.map((d) => ({ ...d.data(), id: d.id })).filter((t) => t.registrada >= desde)), alError));
      };
      const quitarFam = onSnapshot(fam(fid), (s) => {
        const f = s.exists() ? { id: s.id, ...s.data() } : null;
        const esAdmin = !!f && (f.admins ? f.admins.includes(uid) : f.creador === uid);
        alCambiar('familia', f);
        if (esAdmin !== rol) { rol = esAdmin; alCambiar('rol', esAdmin); conRol(esAdmin); }
      }, alError);
      return () => { quitarFam(); detenerDatos(); };
    },

    /** Guarda sin esperar al servidor: funciona sin internet y se sube al reconectar. */
    guardar(fid, coleccion, id, obj) {
      const ref = id ? doc(col(fid, coleccion), id) : doc(col(fid, coleccion));
      const limpio = { ...obj }; delete limpio.id;
      setDoc(ref, limpio).catch(fallo);
      return ref.id;
    },
    borrar(fid, coleccion, id) { deleteDoc(doc(col(fid, coleccion), id)).catch(fallo); },

    /** Solo administrador: corrige quién puede ver cada registro cuando cambian los accesos. */
    ajustarCuentas(fid, coleccion, id, cuentas) {
      updateDoc(doc(col(fid, coleccion), id), { cuentas }).catch(fallo);
    },

    subirDocumento(fid, datos, bytes) {
      const ref = doc(col(fid, 'documentos'));
      const b = writeBatch(db);
      const limpio = { ...datos }; delete limpio.id;
      let n = 0;
      for (let i = 0; i < bytes.length; i += TAM_PARTE) n++;
      b.set(ref, { ...limpio, tamano: bytes.length, partes: n });
      for (let k = 0, i = 0; i < bytes.length; i += TAM_PARTE, k++) {
        b.set(doc(db, 'familias', fid, 'documentos', ref.id, 'partes', String(k)),
          { n: k, datos: Bytes.fromUint8Array(bytes.subarray(i, i + TAM_PARTE)) });
      }
      b.commit().catch(fallo);
      return ref.id;
    },

    async bajarDocumento(fid, d) {
      const s = await getDocs(query(collection(db, 'familias', fid, 'documentos', d.id, 'partes'), orderBy('n')));
      if (s.size < (d.partes || 0)) throw new Error('El documento aún no termina de sincronizarse. Intenta más tarde.');
      const trozos = s.docs.map((p) => p.data().datos.toUint8Array());
      const out = new Uint8Array(trozos.reduce((a, t) => a + t.length, 0));
      let pos = 0;
      for (const t of trozos) { out.set(t, pos); pos += t.length; }
      return out;
    },

    borrarDocumento(fid, d) {
      const b = writeBatch(db);
      for (let i = 0; i < (d.partes || 0); i++) b.delete(doc(db, 'familias', fid, 'documentos', d.id, 'partes', String(i)));
      b.delete(doc(col(fid, 'documentos'), d.id));
      b.commit().catch(fallo);
    },

    COLECCIONES_PERSONALES
  };
}
