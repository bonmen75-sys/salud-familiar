/* Salud Familiar — © Bonmen Systems. Todos los derechos reservados.
 * Prohibida su copia, modificación o distribución sin autorización por escrito de Bonmen Systems.
 *
 * Capa de datos con Firebase (misma estructura que la app Android).
 * Permisos:
 *  - Administrador: solo quien crea el grupo. Ve y edita todo.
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
/** Identificador de este navegador (se guarda en el equipo) y un nombre legible. */
function idCelular() {
  let id = localStorage.getItem('sf_dispositivo');
  if (!id) { id = (crypto.randomUUID?.() || String(Math.random()).slice(2) + Date.now()).replace(/-/g, '').slice(0, 16); localStorage.setItem('sf_dispositivo', id); }
  return id;
}
function nombreCelular() {
  const ua = navigator.userAgent;
  const so = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'equipo';
  const nav = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
  return `${nav} en ${so}`;
}

const COLECCIONES_PERSONALES = ['citas', 'medicamentos', 'mediciones', 'documentos', 'tomas', 'vacunas', 'gastos'];

const SIN_AUTORIZACION = 'Tu cuenta no está autorizada para crear una familia. Entra con el código personal que te dio tu familiar, o pide autorización a Bonmen Systems (81 1682 5530). Si te autorizaron, entra con tu cuenta de Google.';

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
    // 8 caracteres con generador seguro: imposible de adivinar probando códigos
    const gen = () => Array.from(crypto.getRandomValues(new Uint32Array(8)), (n) => LETRAS[n % LETRAS.length]).join('');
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

    /** Crea el grupo; solo quien lo crea es administrador (ya no hay código de administrador). */
    async crearFamilia(uid, email, nombreFamilia, nombrePerfil) {
      const ref = doc(collection(db, 'familias'));
      const b = writeBatch(db);
      b.set(ref, {
        nombre: nombreFamilia.trim(), miembros: [uid], admins: [uid], creador: uid,
        miembrosInfo: { [uid]: { nombre: nombrePerfil || '', email: email || '' } }
      });
      b.set(doc(db, 'usuarios', uid), { familiaId: ref.id }, { merge: true });
      try { await b.commit(); } catch (e) {
        if (/permission/i.test(String(e?.code || e?.message))) throw new Error(SIN_AUTORIZACION);
        throw e;
      }
      setDoc(doc(col(ref.id, 'perfiles')), {
        nombre: nombrePerfil, parentesco: 'Yo', color: '#0B5FA5', cuentas: [uid], cuentasInfo: { [uid]: email || '' }
      }).catch(fallo);
      return ref.id;
    },

    // ---- Candado de Bonmen Systems: quién puede crear familias (solo los dueños ven esta lista)
    escucharAutorizados(cb) {
      return onSnapshot(doc(db, 'sistema', 'autorizados'), (s) => cb(s.exists() ? s.data() : null), () => cb(null));
    },
    autorizarCorreo(correo) { return updateDoc(doc(db, 'sistema', 'autorizados'), { correos: arrayUnion(correo.trim().toLowerCase()) }); },
    quitarAutorizacion(correo) { return updateDoc(doc(db, 'sistema', 'autorizados'), { correos: arrayRemove(correo) }); },
    bloquearFamilia(fid, bloquear) { return updateDoc(doc(db, 'sistema', 'autorizados'), { [`bloqueadas.${fid}`]: bloquear ? true : deleteField() }); },

    // ---- Google Maps: clave guardada por el dueño (sistema/publico)
    async claveMaps() {
      if (this._claveMaps != null) return this._claveMaps;
      try { const d = await getDoc(doc(db, 'sistema', 'publico')); this._claveMaps = (d.exists() && d.data().mapsKey) || ''; } catch { this._claveMaps = ''; }
      return this._claveMaps;
    },
    guardarClaveMaps(clave) { this._claveMaps = clave.trim(); return setDoc(doc(db, 'sistema', 'publico'), { mapsKey: clave.trim() }, { merge: true }); },

    /** Solo con el código personal de un familiar: la cuenta queda ligada a ese perfil y ve solo lo suyo. */
    async unirse(uid, email, nombre, codigoTexto) {
      const codigo = codigoTexto.trim().toUpperCase();
      const c = await getDoc(doc(db, 'codigos', codigo));
      if (!c.exists()) throw new Error('Código no válido');
      const { familiaId: fid, perfilId, tipo } = c.data();
      if (tipo !== 'perfil' || !perfilId) throw new Error('Ese código ya no se usa. Pide al administrador tu código personal.');
      const b = writeBatch(db);
      // El código va en tu documento de usuario: las reglas lo revisan para dejarte entrar
      b.set(doc(db, 'usuarios', uid), { familiaId: fid, codigo }, { merge: true });
      b.update(fam(fid), { miembros: arrayUnion(uid), [`miembrosInfo.${uid}`]: { nombre: nombre || '', email: email || '' } });
      b.update(doc(col(fid, 'perfiles'), perfilId), { cuentas: arrayUnion(uid), [`cuentasInfo.${uid}`]: email || '' });
      await b.commit();
      return fid;
    },

    async salirFamilia(uid, fid) {
      await updateDoc(fam(fid), { miembros: arrayRemove(uid), admins: arrayRemove(uid), [`miembrosInfo.${uid}`]: deleteField() });
      await setDoc(doc(db, 'usuarios', uid), { familiaId: '' }, { merge: true });
    },

    /** Cada cuenta deja anotado su nombre y correo para que el administrador sepa quién es. */
    anotarme(fid, uid, nombre, email) {
      return updateDoc(fam(fid), { [`miembrosInfo.${uid}`]: { nombre: nombre || '', email: email || '' } });
    },

    /** Solo el creador: quita a otra cuenta el rol de administrador (sigue como familiar). */
    quitarAdmin(fid, uid) { return updateDoc(fam(fid), { admins: arrayRemove(uid) }); },

    /** Solo administrador: saca una cuenta del grupo y le quita el acceso a todos los perfiles. */
    async sacarDelGrupo(fid, uid, perfilIds) {
      const b = writeBatch(db);
      b.update(fam(fid), { miembros: arrayRemove(uid), admins: arrayRemove(uid), [`miembrosInfo.${uid}`]: deleteField() });
      for (const pid of perfilIds) b.update(doc(col(fid, 'perfiles'), pid), { cuentas: arrayRemove(uid), [`cuentasInfo.${uid}`]: deleteField() });
      await b.commit();
    },

    /** Celulares: este equipo y, para el administrador, aprobar / quitar / configurar. */
    idCelular, nombreCelular,
    aprobarCelular(fid, id) { return updateDoc(doc(col(fid, 'dispositivos'), id), { estado: 'aprobado' }); },
    quitarCelular(fid, id) { return deleteDoc(doc(col(fid, 'dispositivos'), id)); },
    configurarCelulares(fid, aprobar, max) { return updateDoc(fam(fid), { aprobarCelulares: aprobar, maxCelulares: max }); },

    /** Solo administrador: liga una cuenta del grupo a un familiar (verá solo lo de ese familiar). */
    ligarCuenta(fid, perfilId, uid, email) {
      return updateDoc(doc(col(fid, 'perfiles'), perfilId), { cuentas: arrayUnion(uid), [`cuentasInfo.${uid}`]: email || '' });
    },

    /** Solo administrador: borra el antiguo código de administrador para que ya nadie pueda usarlo. */
    async retirarCodigoAdmin(fid, codigo) {
      const b = writeBatch(db);
      b.delete(doc(db, 'codigos', codigo));
      b.update(fam(fid), { codigo: deleteField() });
      await b.commit();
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
        for (const c of ['perfiles', 'citas', 'medicamentos', 'mediciones', 'documentos', 'vacunas', 'gastos']) {
          quitarDatos.push(onSnapshot(propio(c), (s) => alCambiar(c, s.docs.map((d) => ({ ...d.data(), id: d.id }))), alError));
        }
        if (esAdmin) quitarDatos.push(onSnapshot(col(fid, 'dispositivos'), (s) => alCambiar('dispositivos', s.docs.map((d) => ({ ...d.data(), id: d.id }))), () => {}));
        else alCambiar('dispositivos', []);
        // Ubicación compartida desde los celulares (solo la ven los administradores)
        if (esAdmin) quitarDatos.push(onSnapshot(col(fid, 'ubicaciones'), (s) => alCambiar('ubicaciones', s.docs.map((d) => ({ ...d.data(), id: d.id }))), () => {}));
        else alCambiar('ubicaciones', []);
        const desde = Date.now() - 30 * 864e5;
        const qTomas = esAdmin ? query(col(fid, 'tomas'), where('registrada', '>=', desde)) : propio('tomas');
        quitarDatos.push(onSnapshot(qTomas, (s) => alCambiar('tomas', s.docs.map((d) => ({ ...d.data(), id: d.id })).filter((t) => t.registrada >= desde)), alError));
      };
      // Este navegador: se registra y espera la aprobación del administrador (si el grupo la pide)
      let quitarCel = null, estadoCel = '';
      const vigilarCelular = () => {
        if (quitarCel) return;
        const ref = doc(col(fid, 'dispositivos'), `${uid}_${idCelular()}`);
        quitarCel = onSnapshot(ref, async (s) => {
          if (s.exists()) {
            const e = s.data().estado || 'pendiente';
            if (e === 'aprobado' && estadoCel !== 'aprobado') updateDoc(ref, { ultimo: Date.now() }).catch(() => {});
            estadoCel = e; alCambiar('celular', e); return;
          }
          if (s.metadata.fromCache) return;
          try {
            const f = (await getDoc(fam(fid))).data() || {};
            const ok = !f.aprobarCelulares || f.creador === uid;
            await setDoc(ref, { uid, nombre: nombreCelular(), email: auth.currentUser?.email || '', estado: ok ? 'aprobado' : 'pendiente', app: 'Web', creado: Date.now(), ultimo: Date.now() });
          } catch { alCambiar('celular', 'error'); }
        }, () => alCambiar('celular', 'error'));
      };
      const quitarFam = onSnapshot(fam(fid), (s) => {
        const f = s.exists() ? { id: s.id, ...s.data() } : null;
        if (f && (f.miembros || []).includes(uid)) vigilarCelular();
        const esAdmin = !!f && (f.admins ? f.admins.includes(uid) : f.creador === uid);
        alCambiar('familia', f);
        if (esAdmin !== rol) { rol = esAdmin; alCambiar('rol', esAdmin); conRol(esAdmin); }
      }, (e) => {
        // El administrador sacó esta cuenta del grupo
        if (e?.code === 'permission-denied') { detenerDatos(); alCambiar('sinAcceso', true); } else alError(e);
      });
      return () => { quitarFam(); detenerDatos(); quitarCel?.(); };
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

    /** Reemplaza el archivo de un documento (al agregar páginas) y actualiza sus datos. */
    reemplazarArchivo(fid, d, bytes, extra) {
      const b = writeBatch(db);
      let n = 0;
      for (let i = 0; i < bytes.length; i += TAM_PARTE) n++;
      for (let k = 0, i = 0; i < bytes.length; i += TAM_PARTE, k++) {
        b.set(doc(db, 'familias', fid, 'documentos', d.id, 'partes', String(k)),
          { n: k, datos: Bytes.fromUint8Array(bytes.subarray(i, i + TAM_PARTE)) });
      }
      for (let k = n; k < (d.partes || 0); k++) b.delete(doc(db, 'familias', fid, 'documentos', d.id, 'partes', String(k)));
      b.update(doc(col(fid, 'documentos'), d.id), { ...extra, tamano: bytes.length, partes: n });
      return b.commit();
    },

    /** Restaurar: lee los ids que ya existen en una colección (del servidor). */
    async idsDe(fid, coleccion) { return new Set((await getDocs(col(fid, coleccion))).docs.map((d) => d.id)); },
    /** Restaurar: guarda un registro con su mismo id (y el archivo, si es documento). */
    async restaurar(fid, coleccion, id, datos, bytes) {
      const b = writeBatch(db);
      const limpio = { ...datos }; delete limpio.id;
      if (bytes) {
        let n = 0;
        for (let k = 0, i = 0; i < bytes.length; i += TAM_PARTE, k++, n++) {
          b.set(doc(db, 'familias', fid, coleccion, id, 'partes', String(k)), { n: k, datos: Bytes.fromUint8Array(bytes.subarray(i, i + TAM_PARTE)) });
        }
        Object.assign(limpio, { partes: n, tamano: bytes.length });
      }
      b.set(doc(col(fid, coleccion), id), limpio);
      return b.commit();
    },

    /** Cambia título, tipo, fecha, notas o familiar sin volver a subir el archivo. */
    actualizarDocumento(fid, id, campos) { return updateDoc(doc(col(fid, 'documentos'), id), campos); },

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
