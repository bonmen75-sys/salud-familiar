/* Salud Familiar — © Bonmen Systems.
 * Modo de prueba SIN Firebase (solo en tu PC: http://localhost/...?prueba=1).
 * Guarda todo en este navegador e imita los permisos de administrador y familiar.
 */
const CLAVE = 'salud_familiar_prueba';
const COLS = ['perfiles', 'medicos', 'citas', 'medicamentos', 'mediciones', 'documentos', 'tomas', 'vacunas', 'gastos'];

export function crearDatosPrueba() {
  let bd = JSON.parse(localStorage.getItem(CLAVE) || 'null') || { usuarios: {}, familias: {}, codigos: {}, sesion: null, archivos: {} };
  const oyentes = new Set();
  let cbUsuario = null;
  const grabar = () => { localStorage.setItem(CLAVE, JSON.stringify(bd)); emitir(); };
  const nuevoId = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  const nuevoCodigo = () => Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, 'X');
  const usuarioActual = () => (bd.sesion ? { uid: bd.sesion, email: bd.usuarios[bd.sesion].email, nombre: bd.usuarios[bd.sesion].nombre } : null);

  function emitir() {
    for (const o of oyentes) {
      const f = bd.familias[o.fid];
      if (!f) { o.cb('familia', null); continue; }
      if (!f.miembros.includes(o.uid)) { oyentes.delete(o); o.cb('sinAcceso', true); continue; }
      const esAdmin = f.admins.includes(o.uid);
      o.cb('familia', { id: o.fid, nombre: f.nombre, codigo: f.codigo, miembros: f.miembros, admins: f.admins, creador: f.creador, miembrosInfo: f.miembrosInfo || {}, calendarioAutomatico: !!f.calendarioAutomatico });
      if (esAdmin !== o.rol) { o.rol = esAdmin; o.cb('rol', esAdmin); }
      for (const c of COLS) {
        const todos = Object.entries(f[c] || {}).map(([id, v]) => ({ ...v, id }));
        o.cb(c, esAdmin || c === 'medicos' ? todos : todos.filter((x) => (x.cuentas || []).includes(o.uid)));
      }
    }
  }

  return {
    alCambiarUsuario(cb) { cbUsuario = cb; setTimeout(() => cb(usuarioActual()), 0); return () => {}; },
    async entrar(email) {
      const e = Object.entries(bd.usuarios).find(([, u]) => u.email === email.trim());
      if (!e) throw new Error('auth/invalid-credential');
      bd.sesion = e[0]; grabar(); cbUsuario?.(usuarioActual());
    },
    async registrar(nombre, email) {
      if (Object.values(bd.usuarios).some((u) => u.email === email.trim())) throw new Error('auth/email-already-in-use');
      const uid = nuevoId();
      bd.usuarios[uid] = { nombre: nombre.trim(), email: email.trim(), familiaId: '' };
      bd.sesion = uid; grabar(); cbUsuario?.(usuarioActual());
    },
    async recuperar() {},
    async salir() { bd.sesion = null; grabar(); cbUsuario?.(null); },
    async leerUsuario(uid) { return bd.usuarios[uid] || {}; },
    async crearFamilia(uid, email, nombreFamilia, nombrePerfil) {
      const fid = nuevoId();
      bd.familias[fid] = { nombre: nombreFamilia, miembros: [uid], admins: [uid], creador: uid, miembrosInfo: { [uid]: { nombre: nombrePerfil, email } } };
      for (const c of COLS) bd.familias[fid][c] = {};
      bd.familias[fid].perfiles[nuevoId()] = { nombre: nombrePerfil, parentesco: 'Yo', color: '#0B5FA5', cuentas: [uid], cuentasInfo: { [uid]: email } };
      bd.usuarios[uid].familiaId = fid;
      grabar();
      return fid;
    },
    async unirse(uid, email, nombre, codigo) {
      const c = bd.codigos[codigo.trim().toUpperCase()];
      if (!c) throw new Error('Código no válido');
      if (c.tipo !== 'perfil') throw new Error('Ese código ya no se usa. Pide al administrador tu código personal.');
      const f = bd.familias[c.familiaId];
      if (!f.miembros.includes(uid)) f.miembros.push(uid);
      f.miembrosInfo = { ...(f.miembrosInfo || {}), [uid]: { nombre, email } };
      const p = f.perfiles[c.perfilId];
      p.cuentas = [...new Set([...(p.cuentas || []), uid])];
      p.cuentasInfo = { ...(p.cuentasInfo || {}), [uid]: email };
      bd.usuarios[uid].familiaId = c.familiaId; grabar();
      return c.familiaId;
    },
    async salirFamilia(uid, fid) {
      const f = bd.familias[fid];
      f.miembros = f.miembros.filter((m) => m !== uid); f.admins = f.admins.filter((m) => m !== uid);
      if (f.miembrosInfo) delete f.miembrosInfo[uid];
      bd.usuarios[uid].familiaId = ''; grabar();
    },
    async anotarme(fid, uid, nombre, email) { const f = bd.familias[fid]; f.miembrosInfo = { ...(f.miembrosInfo || {}), [uid]: { nombre, email } }; grabar(); },
    async quitarAdmin(fid, uid) { const f = bd.familias[fid]; f.admins = f.admins.filter((m) => m !== uid); grabar(); },
    async sacarDelGrupo(fid, uid, perfilIds) {
      const f = bd.familias[fid];
      f.miembros = f.miembros.filter((m) => m !== uid); f.admins = f.admins.filter((m) => m !== uid);
      if (f.miembrosInfo) delete f.miembrosInfo[uid];
      for (const pid of perfilIds) { const p = f.perfiles[pid]; p.cuentas = (p.cuentas || []).filter((x) => x !== uid); if (p.cuentasInfo) delete p.cuentasInfo[uid]; }
      grabar();
    },
    async ligarCuenta(fid, perfilId, uid, email) {
      const p = bd.familias[fid].perfiles[perfilId];
      p.cuentas = [...new Set([...(p.cuentas || []), uid])]; p.cuentasInfo = { ...(p.cuentasInfo || {}), [uid]: email }; grabar();
    },
    async retirarCodigoAdmin(fid, codigo) { delete bd.codigos[codigo]; delete bd.familias[fid].codigo; grabar(); },
    async codigoPerfil(fid, perfilId, anterior) {
      const codigo = nuevoCodigo();
      bd.codigos[codigo] = { familiaId: fid, perfilId, tipo: 'perfil' };
      if (anterior) delete bd.codigos[anterior];
      bd.familias[fid].perfiles[perfilId].codigo = codigo; grabar();
      return codigo;
    },
    quitarCuenta(fid, perfilId, uid) {
      const p = bd.familias[fid].perfiles[perfilId];
      p.cuentas = (p.cuentas || []).filter((x) => x !== uid);
      if (p.cuentasInfo) delete p.cuentasInfo[uid];
      grabar();
    },
    escucharAutorizados(cb) { cb(null); return () => {}; },
    async claveMaps() { return ''; }, async guardarClaveMaps() {},
    async autorizarCorreo() {}, async quitarAutorizacion() {}, async bloquearFamilia() {},
    escuchar(fid, uid, cb) {
      const o = { fid, uid, cb, rol: null }; oyentes.add(o); setTimeout(emitir, 0);
      setTimeout(() => { cb('celular', 'aprobado'); cb('dispositivos', []); cb('ubicaciones', []); }, 0);
      return () => oyentes.delete(o);
    },
    guardar(fid, c, id, obj) {
      const i = id || nuevoId(); const limpio = { ...obj }; delete limpio.id;
      bd.familias[fid][c][i] = limpio; grabar(); return i;
    },
    idCelular: () => 'prueba', nombreCelular: () => 'Navegador de prueba',
    async aprobarCelular() {}, async quitarCelular() {},
    async configurarCelulares(fid, aprobar, max) { Object.assign(bd.familias[fid], { aprobarCelulares: aprobar, maxCelulares: max }); grabar(); emitir(); },
    borrar(fid, c, id) { delete bd.familias[fid][c][id]; grabar(); },
    ajustarCuentas(fid, c, id, cuentas) { if (bd.familias[fid][c][id]) { bd.familias[fid][c][id].cuentas = cuentas; grabar(); } },
    subirDocumento(fid, datos, bytes) {
      const i = nuevoId(); let bin = '';
      for (let k = 0; k < bytes.length; k += 8192) bin += String.fromCharCode(...bytes.subarray(k, k + 8192));
      bd.archivos[i] = btoa(bin);
      const limpio = { ...datos, tamano: bytes.length, partes: 1 }; delete limpio.id;
      bd.familias[fid].documentos[i] = limpio; grabar(); return i;
    },
    async bajarDocumento(fid, d) {
      const bin = atob(bd.archivos[d.id] || '');
      return Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    },
    async reemplazarArchivo(fid, d, bytes, extra) {
      let bin = '';
      for (let k = 0; k < bytes.length; k += 8192) bin += String.fromCharCode(...bytes.subarray(k, k + 8192));
      bd.archivos[d.id] = btoa(bin);
      Object.assign(bd.familias[fid].documentos[d.id], extra, { tamano: bytes.length }); grabar(); emitir();
    },
    async idsDe(fid, c) { return new Set(Object.keys(bd.familias[fid][c] || {})); },
    async restaurar(fid, c, id, datos) { const l = { ...datos }; delete l.id; bd.familias[fid][c][id] = l; grabar(); emitir(); },
    async actualizarDocumento(fid, id, campos) { Object.assign(bd.familias[fid].documentos[id], campos); grabar(); emitir(); },
    borrarDocumento(fid, d) { delete bd.archivos[d.id]; delete bd.familias[fid].documentos[d.id]; grabar(); },
    COLECCIONES_PERSONALES: ['citas', 'medicamentos', 'mediciones', 'documentos', 'tomas', 'vacunas', 'gastos']
  };
}
