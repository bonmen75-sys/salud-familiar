/* Salud Familiar (versión web) — © Bonmen Systems. Todos los derechos reservados.
 * Prohibida su copia, modificación, ingeniería inversa o distribución sin autorización por escrito de Bonmen Systems.
 * Contacto: julio@bonmensystems.com
 */
import { firebaseConfig, dominiosPermitidos } from './config.js';

const VERSION = '1.7.1';
const AVISO_LEGAL = 'Software propiedad de Bonmen Systems. Prohibida su copia, modificación, ingeniería inversa o distribución sin autorización por escrito.';
const COLORES = ['#0B5FA5', '#13A89E', '#D97706', '#E11D48', '#7C3AED', '#059669', '#475569'];
const ESPECIALIDADES = ['Medicina general', 'Laboratorio', 'Dentista', 'Pediatría', 'Cardiología', 'Ginecología', 'Oftalmología', 'Nutrición', 'Estudio de imagen'];
// Para sugerir al escribir (más completa que los botones rápidos)
const ESPECIALIDADES_TODAS = [...ESPECIALIDADES, 'Medicina interna', 'Medicina familiar', 'Traumatología y ortopedia', 'Endocrinología',
  'Gastroenterología', 'Neurología', 'Dermatología', 'Urología', 'Reumatología', 'Psiquiatría', 'Psicología', 'Otorrinolaringología',
  'Neumología', 'Nefrología', 'Oncología', 'Hematología', 'Geriatría', 'Rehabilitación', 'Fisioterapia', 'Cirugía general', 'Angiología',
  'Alergología', 'Infectología', 'Ortodoncia', 'Optometría', 'Ultrasonido', 'Rayos X', 'Tomografía', 'Resonancia magnética', 'Mastografía',
  'Electrocardiograma', 'Química sanguínea', 'Biometría hemática', 'Examen general de orina', 'Hemoglobina glucosilada', 'Perfil de lípidos'];
// Medicamentos comunes en México para sugerir al escribir
const MEDICAMENTOS_COMUNES = ['Paracetamol', 'Ibuprofeno', 'Naproxeno', 'Diclofenaco', 'Ketorolaco', 'Metamizol', 'Tramadol',
  'Metformina', 'Glibenclamida', 'Sitagliptina', 'Linagliptina', 'Dapagliflozina', 'Empagliflozina', 'Insulina glargina', 'Insulina NPH',
  'Losartán', 'Enalapril', 'Captopril', 'Amlodipino', 'Nifedipino', 'Telmisartán', 'Valsartán', 'Metoprolol', 'Propranolol',
  'Hidroclorotiazida', 'Clortalidona', 'Furosemida', 'Espironolactona', 'Atorvastatina', 'Rosuvastatina', 'Pravastatina', 'Bezafibrato', 'Ezetimiba',
  'Ácido acetilsalicílico', 'Clopidogrel', 'Warfarina', 'Rivaroxabán', 'Apixabán', 'Omeprazol', 'Pantoprazol', 'Esomeprazol', 'Ranitidina',
  'Butilhioscina', 'Metoclopramida', 'Loperamida', 'Senósidos', 'Lactulosa', 'Levotiroxina', 'Tiamazol', 'Prednisona', 'Dexametasona', 'Hidrocortisona',
  'Amoxicilina', 'Amoxicilina con ácido clavulánico', 'Azitromicina', 'Claritromicina', 'Ciprofloxacino', 'Levofloxacino', 'Cefalexina', 'Ceftriaxona',
  'Nitrofurantoína', 'Trimetoprima con sulfametoxazol', 'Metronidazol', 'Fluconazol', 'Aciclovir', 'Loratadina', 'Cetirizina', 'Desloratadina',
  'Clorfenamina', 'Salbutamol', 'Budesonida', 'Montelukast', 'Ambroxol', 'Sertralina', 'Fluoxetina', 'Escitalopram', 'Paroxetina', 'Clonazepam',
  'Alprazolam', 'Diazepam', 'Quetiapina', 'Gabapentina', 'Pregabalina', 'Carbamazepina', 'Ácido valproico', 'Levetiracetam', 'Alopurinol',
  'Colchicina', 'Tamsulosina', 'Finasterida', 'Sildenafil', 'Calcio con vitamina D', 'Vitamina D', 'Complejo B', 'Ácido fólico', 'Sulfato ferroso',
  'Vitamina B12', 'Magnesio', 'Glucosamina', 'Condroitina', 'Hialoflex', 'Silimarina', 'Ácido ursodesoxicólico', 'Pioglitazona'];
/** Lugares de OpenStreetMap (servicio Photon, gratis y sin clave) en México que coinciden con lo escrito. */
const MAX_BUSQUEDAS_DIA = 150; // por equipo, para usar el servicio con respeto
function textoLugar(p) {
  const calle = [p.street, p.housenumber].filter(Boolean).join(' ');
  return [...new Set([p.name, calle, p.district || p.locality, p.city, p.state].filter(Boolean))].join(', ');
}
async function buscarLugares(texto) {
  const q = texto.trim();
  if (q.length < 3) return [];
  const hoy = new Date().toISOString().slice(0, 10);
  const uso = LS.get('lugaresUso', {});
  const n = uso.dia === hoy ? uso.n : 0;
  if (n >= MAX_BUSQUEDAS_DIA) return [];
  LS.set('lugaresUso', { dia: hoy, n: n + 1 });
  try {
    const r = await fetch('https://photon.komoot.io/api/?limit=6&lat=25.67&lon=-100.31&bbox=-118.6,14.4,-86.5,32.8&q=' + encodeURIComponent(q));
    if (!r.ok) return [];
    const j = await r.json();
    return [...new Set((j.features || []).map((f) => textoLugar(f.properties || {})).filter(Boolean))];
  } catch (e) { console.warn('Sin sugerencias de lugares', e); return []; }
}
/** Conecta un campo de lugar con su <datalist>: a lo propio le suma lugares de OpenStreetMap al dejar de teclear. */
function conectarLugar(input, listaId, propios) {
  if (!input) return;
  let espera = null, ultimo = '';
  input.addEventListener('input', () => {
    clearTimeout(espera);
    const t = input.value.trim();
    if (t.length < 3 || t === ultimo) return;
    espera = setTimeout(async () => {
      ultimo = t;
      const deMaps = await buscarLugares(t);
      const dl = document.getElementById(listaId);
      if (dl && input.value.trim() === t) dl.outerHTML = listaSugerencias(listaId, [...deMaps, ...propios]);
    }, 450);
  });
}

/** <datalist> sin repetidos (sin importar acentos ni mayúsculas): el navegador sugiere al escribir. */
function listaSugerencias(id, valores) {
  const vistos = new Set();
  const ops = valores.filter((v) => {
    const k = String(v || '').normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().trim();
    if (!k || vistos.has(k)) return false;
    vistos.add(k); return true;
  });
  return `<datalist id="${id}">${ops.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>`;
}
const CHECKLIST_BASE = ['Identificación / seguro médico', 'Estudios anteriores', 'Orden médica'];
const AVISOS_CITA = [[10080, '1 semana antes'], [1440, '1 día antes'], [180, '3 horas antes'], [60, '1 hora antes'], [30, '30 minutos antes'], [0, 'A la hora de la cita']];
const TIPOS_DOC = ['Receta', 'Estudio', 'Análisis', 'Otro'];
const TIPOS_SANGRE = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const TIPOS_MEDICION = ['Peso (kg)', 'Presión arterial', 'Glucosa (mg/dL)', 'Temperatura (°C)', 'Talla (cm)', 'Otro'];
const MAX_ARCHIVO = 6 * 1024 * 1024;

// ======================================================================= Estado

const S = {
  usuario: null, cargando: true, fid: null, familia: null, esAdmin: false,
  perfiles: [], medicos: [], citas: [], medicamentos: [], mediciones: [], documentos: [], tomas: [], vacunas: [], gastos: [],
  celular: 'revisando', dispositivos: [], ubicaciones: [],
  vista: 'inicio', param: '', filtro: '', pestanaCitas: 0, buscar: '', verInactivos: false, filtroTipoDoc: '', buscarMedico: ''
};
let D = null;
let dejarDeEscuchar = null;
let nombreRegistro = '';
const raiz = document.getElementById('raiz');

// ======================================================================= Utilidades

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, base = document) => base.querySelector(sel);
const $$ = (sel, base = document) => [...base.querySelectorAll(sel)];
const LOC = 'es-MX';
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const fmtFecha = (ms) => ms ? cap(new Date(ms).toLocaleDateString(LOC, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })) : '';
/** Hora con a.m./p.m. («1:00 p.m.»), para no confundir la madrugada con la tarde. */
const hora12 = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number);
  if (Number.isNaN(h)) return hhmm;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m || 0).padStart(2, '0')} ${h < 12 ? 'a.m.' : 'p.m.'}`;
};
const fmtHora = (ms) => { const d = new Date(ms); return hora12(`${d.getHours()}:${d.getMinutes()}`); };
const fmtFechaHora = (ms) => ms ? `${fmtFecha(ms)} · ${fmtHora(ms)}` : '';
const pad = (n) => String(n).padStart(2, '0');
const inicioDia = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
const sumarDias = (ms, n) => { const d = new Date(ms); d.setDate(d.getDate() + n); return d.getTime(); };
const claveDia = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const aInputFecha = (ms) => ms ? claveDia(ms) : '';
const aInputHora = (ms) => ms ? `${pad(new Date(ms).getHours())}:${pad(new Date(ms).getMinutes())}` : '';
const deInputs = (f, h) => { if (!f) return 0; const [y, m, d] = f.split('-').map(Number); const [hh, mm] = (h || '12:00').split(':').map(Number); return new Date(y, m - 1, d, hh, mm).getTime(); };
const minutosDe = (h) => { const [a, b] = String(h).split(':').map(Number); return (a || 0) * 60 + (b || 0); };
const idToma = (medId, dia, hora) => `${medId}_${dia}_${String(hora).replace(':', '')}`;
const iniciales = (n) => { const p = String(n || '?').trim().split(/\s+/); return (p.length > 1 ? p[0][0] + p[1][0] : p[0].slice(0, 2)).toUpperCase(); };
const perfil = (id) => S.perfiles.find((p) => p.id === id);
const nombreDe = (id) => perfil(id)?.nombre || 'Sin asignar';
const colorDe = (id) => perfil(id)?.color || '#64748B';
const medico = (id) => S.medicos.find((m) => m.id === id);
/** Cada registro guarda qué cuentas pueden verlo (las del perfil al que pertenece). */
const cuentasDe = (perfilId) => [...(perfil(perfilId)?.cuentas || [])].sort();
const conCuentas = (obj) => ({ ...obj, cuentas: cuentasDe(obj.perfilId) });
const guardarReg = (coleccion, id, obj) => D.guardar(S.fid, coleccion, id, conCuentas(obj));
const porNombre = (a, b) => (a.nombre || '').localeCompare(b.nombre || '', LOC);
function edad(ms) {
  if (!ms) return '';
  const n = new Date(ms), h = new Date();
  let a = h.getFullYear() - n.getFullYear();
  if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) a--;
  return a <= 0 ? 'menos de 1 año' : `${a} años`;
}
function cuenta(ms) {
  const dias = Math.round((inicioDia(ms) - inicioDia(Date.now())) / 864e5);
  if (ms < Date.now() - 2 * 36e5) return ['Vencida', 'rojo'];
  if (dias <= 0) return ['Hoy', 'ambar'];
  if (dias === 1) return ['Mañana', 'ambar'];
  return [`En ${dias} días`, 'azul'];
}

const P = {
  home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
  evento: 'M17 12h-5v5h5v-5zM16 1v2H8V1H6v2H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V5a2 2 0 00-2-2h-1V1h-2zm3 18H5V8h14v11z',
  pastilla: 'M4.22 11.29l7.07-7.07a5 5 0 017.07 7.07l-7.07 7.07a5 5 0 01-7.07-7.07zm1.41 1.42a3 3 0 004.24 4.24l3.54-3.54-4.24-4.24-3.54 3.54z',
  grupo: 'M16 11a3 3 0 100-6 3 3 0 000 6zm-8 0a3 3 0 100-6 3 3 0 000 6zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
  mas: 'M6 10a2 2 0 100 4 2 2 0 000-4zm12 0a2 2 0 100 4 2 2 0 000-4zm-6 0a2 2 0 100 4 2 2 0 000-4z',
  add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
  cerrar: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  atras: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
  editar: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 000-1.41l-2.34-2.34a1 1 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
  borrar: 'M6 19a2 2 0 002 2h8a2 2 0 002-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
  tel: 'M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2a1 1 0 011.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1.02l-2.2 2.2z',
  lugar: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 010-5 2.5 2.5 0 010 5z',
  ok: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
  campana: 'M12 22a2 2 0 002-2h-4a2 2 0 002 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4a1.5 1.5 0 00-3 0v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
  compartir: 'M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11A3 3 0 1015 5c0 .24.04.47.09.7L8.04 9.81A3 3 0 103 12a3 3 0 005.04 2.19l7.12 4.16c-.05.21-.08.43-.08.65a2.92 2.92 0 102.92-2.92z',
  alarma: 'M17 13h-4v4h-2v-4H7v-2h4V7h2v4h4v2zM19 3h-1V1h-2v2H8V1H6v2H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V5a2 2 0 00-2-2zm0 16H5V8h14v11z',
  bajar: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
  doc: 'M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z',
  ubicacion: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 010-5 2.5 2.5 0 010 5z',
  hospital: 'M19 3H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V5a2 2 0 00-2-2zm-1 11h-4v4h-4v-4H6v-4h4V6h4v4h4v4z',
  ajustes: 'M19.14 12.94a7.5 7.5 0 000-1.88l2.03-1.58a.5.5 0 00.12-.61l-1.92-3.32a.5.5 0 00-.59-.22l-2.39.96a7 7 0 00-1.63-.94l-.36-2.54A.5.5 0 0013.92 2h-3.84a.5.5 0 00-.5.42l-.36 2.54c-.59.24-1.13.56-1.63.94l-2.39-.96a.5.5 0 00-.59.22L2.69 8.48a.5.5 0 00.12.61l2.03 1.58a7.5 7.5 0 000 1.88l-2.03 1.58a.5.5 0 00-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.04.7 1.63.94l.36 2.54c.05.24.25.42.5.42h3.84c.25 0 .45-.18.5-.42l.36-2.54c.59-.24 1.13-.56 1.63-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.5.5 0 00-.12-.61l-2.03-1.58zM12 15.6a3.6 3.6 0 110-7.2 3.6 3.6 0 010 7.2z',
  info: 'M12 2a10 10 0 100 20 10 10 0 000-20zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z',
  reloj: 'M12 2a10 10 0 100 20 10 10 0 000-20zm0 18a8 8 0 110-16 8 8 0 010 16zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
  camara: 'M12 15.2a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4zM9 2L7.17 4H4a2 2 0 00-2 2v12a2 2 0 002 2h16a2 2 0 002-2V6a2 2 0 00-2-2h-3.17L15 2H9z',
  clip: 'M16.5 6v11.5a4 4 0 01-8 0V5a2.5 2.5 0 015 0v10.5a1 1 0 01-2 0V6H10v9.5a2.5 2.5 0 005 0V5a4 4 0 00-8 0v12.5a5.5 5.5 0 0011 0V6h-1.5z',
  chat: 'M20 2H4a2 2 0 00-2 2v18l4-4h14a2 2 0 002-2V4a2 2 0 00-2-2z',
  abrir: 'M19 19H5V5h7V3H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z',
  celular: 'M16 1H8a2.5 2.5 0 00-2.5 2.5v17A2.5 2.5 0 008 23h8a2.5 2.5 0 002.5-2.5v-17A2.5 2.5 0 0016 1zm-2 20h-4v-1h4v1zm3.25-3H6.75V4h10.5v14z',
  web: 'M12 2a10 10 0 100 20 10 10 0 000-20zm6.93 6h-2.95a15.6 15.6 0 00-1.38-3.56A8 8 0 0118.93 8zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14a7.9 7.9 0 010-4h3.38a16.5 16.5 0 000 4H4.26zm.81 2h2.95c.32 1.25.78 2.45 1.38 3.56A8 8 0 015.07 16zm2.95-8H5.07a8 8 0 014.33-3.56A15.6 15.6 0 008.02 8zM12 19.96A14.1 14.1 0 0110.09 16h3.82A14.1 14.1 0 0112 19.96zM14.34 14H9.66a14.7 14.7 0 010-4h4.68a14.7 14.7 0 010 4zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95a8 8 0 01-4.33 3.56zM16.36 14a16.5 16.5 0 000-4h3.38a7.9 7.9 0 010 4h-3.38z',
  candado: 'M18 8h-1V6a5 5 0 00-10 0v2H6a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V10a2 2 0 00-2-2zm-6 9a2 2 0 110-4 2 2 0 010 4zm3.1-9H8.9V6a3.1 3.1 0 016.2 0v2z',
  copiar: 'M16 1H4a2 2 0 00-2 2v14h2V3h12V1zm3 4H8a2 2 0 00-2 2v14a2 2 0 002 2h11a2 2 0 002-2V7a2 2 0 00-2-2zm0 16H8V7h11v14z'
};
const I = (n, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const LOGO = `<svg class="logo" viewBox="0 0 108 108" aria-hidden="true"><rect width="108" height="108" rx="24" fill="#0B5FA5"/><rect x="28" y="36" width="52" height="40" rx="4" fill="#fff"/><path d="M32 36h44a4 4 0 0 1 4 4v6H28v-6a4 4 0 0 1 4-4z" fill="#13A89E"/><rect x="40" y="31" width="4" height="9" fill="#fff"/><rect x="64" y="31" width="4" height="9" fill="#fff"/><path d="M50 51h8v7h7v8h-7v7h-8v-7h-7v-8h7z" fill="#E53950"/></svg>`;
const PIE = `<div class="pie">© Bonmen Systems · Todos los derechos reservados</div>`;

let toastTimer;
function aviso(msg) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.remove('oculto');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('oculto'), 3000);
}

function traducirError(e) {
  const m = String(e?.code || e?.message || e);
  if (/invalid-credential|wrong-password|invalid-login/.test(m)) return 'Correo o contraseña incorrectos.';
  if (/user-not-found/.test(m)) return 'No existe una cuenta con ese correo.';
  if (/email-already-in-use/.test(m)) return 'Ese correo ya tiene cuenta. Entra con tu contraseña.';
  if (/invalid-email/.test(m)) return 'El correo no es válido.';
  if (/weak-password/.test(m)) return 'La contraseña debe tener al menos 6 caracteres.';
  if (/network|unavailable|offline/i.test(m)) return 'Sin conexión a internet.';
  if (/permission/i.test(m)) return 'Sin permiso. Revisa las reglas de Firestore.';
  if (/too-many-requests/.test(m)) return 'Demasiados intentos. Espera unos minutos.';
  return e?.message || 'Ocurrió un error.';
}

function descargar(nombre, contenido, tipo) {
  const url = URL.createObjectURL(contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo }));
  const a = document.createElement('a'); a.href = url; a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const abrirExterno = (url) => window.open(url, '_blank', 'noopener');
const compartirTexto = (txt) => {
  if (navigator.share) navigator.share({ title: 'Salud Familiar', text: txt }).catch(() => {});
  else abrirExterno('https://wa.me/?text=' + encodeURIComponent(txt));
};
const urlTel = (t) => 'tel:' + String(t).replace(/[^\d+]/g, '');
const urlWa = (t, texto = '') => { let n = String(t || '').replace(/\D/g, ''); if (n.length === 10) n = '52' + n; return `https://wa.me/${n}${texto ? '?text=' + encodeURIComponent(texto) : ''}`; };
/** Número para pedir o cambiar citas: el de recepción si lo hay; si no, el del doctor. */
const telCitas = (m) => (m?.agendaTelefono || m?.telefono || '');
/** Mensaje listo para pedir una cita con este médico. */
const textoAgendar = (m, paciente = '') => `Hola${m.agendaNombre ? ' ' + m.agendaNombre : ''}, buen día. Quisiera agendar una cita con ${m.nombre ? 'el/la Dr(a). ' + m.nombre : 'el doctor'}${paciente ? ' para ' + paciente : ''}. ¿Qué disponibilidad tienen? Gracias.`;
const urlMapa = (dir) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(dir);
const nombreArchivo = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 _.-]/g, '').trim().replace(/\s+/g, '_') || 'archivo';

// ======================================================================= Calendario (alarmas que suenan con la app cerrada)

const utc = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
const zona = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Mexico_City';
const icsTexto = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (c) => '\\' + c);

/** Citas de laboratorio, estudios o vacunas: ahí no se piden recetas. */
function esEstudio(motivo, especialidad) {
  const t = `${motivo || ''} ${especialidad || ''}`.toLowerCase().normalize('NFD').replace(/\p{M}+/gu, '');
  return /laborator|analisis|estudio|imagen|rayos|radiograf|ultrason|ecograf|tomograf|resonancia|mastograf|densitomet|electrocardiog|muestra|vacuna/.test(t);
}

// Listas para armar la dosis (las mismas que en la app)
const DOSIS_CANT = ['¼', '½', '¾', '1', '1½', '2', '2½', '3', '4', '5', '6', '8', '10', '15', '20', '30'];
const DOSIS_FORMA = ['tableta', 'cápsula', 'gragea', 'cucharada', 'cucharadita', 'gota', 'ml', 'sobre', 'inyección', 'ampolleta', 'parche', 'aplicación', 'inhalación', 'disparo', 'supositorio', 'óvulo', 'unidad'];
const DOSIS_UNIDAD = ['mg', 'g', 'mcg', 'ml', 'UI', '%', 'mg/ml', 'mg/5 ml'];
const PLURALES = { 'inyección': 'inyecciones', 'aplicación': 'aplicaciones', 'inhalación': 'inhalaciones', unidad: 'unidades', ml: 'ml' };
const pluralForma = (f, c) => (['¼', '½', '¾', '1'].includes(c) ? f : PLURALES[f] || f + 's');
function componerDosis(c, f, v, u) {
  c = (c || '').trim(); v = (v || '').trim();
  const a = [c, f ? pluralForma(f, c) : ''].filter(Boolean).join(' ');
  const b = v ? `${v} ${u || ''}`.trim() : '';
  return a && b ? `${a} de ${b}` : a || b;
}
const sinAcento = (t) => String(t).toLowerCase().normalize('NFD').replace(/\p{M}+/gu, '');
/** Separa un texto viejo («1 tableta 500mg») en sus partes; null si no se entiende. */
function separarDosis(texto) {
  const r = /^\s*(\d+(?:[.,]\d+)?|¼|½|¾|1½|2½)?\s*([a-záéíóúñ]+)?\.?\s*(?:de\s+)?(\d+(?:[.,]\d+)?)?\s*(mg\/5 ?ml|mg\/ml|mcg|mg|g|ml|ui|%)?\s*$/i.exec(String(texto || '').trim());
  if (!r) return null;
  let [, c = '', p = '', v = '', u = ''] = r;
  if (p && !v && !u && ['mg', 'g', 'mcg', 'ui'].includes(p.toLowerCase())) { v = c; u = p; c = ''; p = ''; }
  let f = '';
  if (p) { f = DOSIS_FORMA.find((x) => sinAcento(x) === sinAcento(p) || sinAcento(pluralForma(x, '2')) === sinAcento(p)); if (!f) return null; }
  if (!c && !f && !v) return null;
  const uni = DOSIS_UNIDAD.find((x) => x.replace(' ', '').toLowerCase() === u.replace(' ', '').toLowerCase()) || u;
  return { c, f, v: v.replace(',', '.'), u: v ? uni || 'mg' : '' };
}

/** Medicamentos activos del familiar que necesitan receta y hay que pedir en esta cita
 *  (los que no tienen médico asignado o los que receta el médico de la cita). */
// ¿Coinciden dos especialidades? «Oftalmología» = «Oftalmológico»; «Medicina interna» ≠ «Medicina general».
const palabrasEsp = (t) => sinAcento(t || '').split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
function coincidenEsp(espMed, textoCita) {
  const e = palabrasEsp(espMed); if (!e.length) return false;
  const c = palabrasEsp(textoCita);
  return e.every((w) => c.some((x) => x.startsWith(w.slice(0, 6)) || w.startsWith(x.slice(0, 6))));
}
/** ¿Se pide la receta de m en esta cita? Mismo médico, o misma especialidad que la cita. */
/** Un medicamento se puede pedir en varias consultas: «Neurología, Medicina general». */
const consultas = (recetaEn) => String(recetaEn || '').split(/\s*[,;]\s*/).map((x) => x.trim()).filter(Boolean);
function vaEnCita(m, c) {
  if (m.medicoId && m.medicoId === c.medicoId) return true;
  const lista = consultas(m.recetaEn);
  if (!lista.length && medico(m.medicoId)?.especialidad) lista.push(medico(m.medicoId).especialidad);
  const texto = `${c.motivo || ''} ${medico(c.medicoId)?.especialidad || ''}`;
  return lista.some((e) => coincidenEsp(e, texto));
}
const sinConsulta = (m) => m.activo !== false && m.necesitaReceta && !m.recetaEn && !m.medicoId;
function opcionesConsulta(perfilId) {
  const vistos = new Set();
  return [...S.citas.filter((c) => c.perfilId === perfilId).map((c) => (c.motivo || '').trim()), ...ESPECIALIDADES, 'Medicina interna']
    .filter((o) => o && !esEstudio(o) && !vistos.has(o.toLowerCase()) && vistos.add(o.toLowerCase()));
}
function tarjetaSinConsulta(filtro) {
  const l = S.medicamentos.filter((m) => sinConsulta(m) && (!filtro || m.perfilId === filtro)).sort(porNombre);
  if (!l.length) return '';
  return `<div class="tarjeta" style="background:var(--pri-claro);border-color:transparent"><b style="color:var(--pri)">💊 ¿En qué consulta se pide cada receta?</b>
    <div class="t-chico">Así cada cita muestra solo los medicamentos que le tocan.</div>
    ${l.map((m) => `<div class="fila" style="margin-top:.45rem"><div class="crece"><b>${esc(m.nombre)}</b><div class="t-chico">${esc(nombreDe(m.perfilId))}</div></div>
      <select class="buscar" style="max-width:48%" data-cambio="recetaEn" data-id="${esc(m.id)}"><option value="">Elegir…</option>${opcionesConsulta(m.perfilId).map((o) => `<option>${esc(o)}</option>`).join('')}</select></div>`).join('')}</div>`;
}

function medsPorRecetar(c) {
  if (esEstudio(c.motivo, medico(c.medicoId)?.especialidad)) return [];
  return S.medicamentos.filter((m) => m.perfilId === c.perfilId && m.activo !== false && m.necesitaReceta && vaEnCita(m, c)).sort(porNombre);
}
/** Recetas de la cita: las que tocan pedir (programada) más las ya marcadas (aunque la cita ya pasó). */
function recetasDeCita(c) {
  const marcadas = Object.keys(c.recetas || {});
  const porPedir = c.estado === 'Programada' ? medsPorRecetar(c) : [];
  const extra = S.medicamentos.filter((m) => marcadas.includes(m.id) && !porPedir.some((p) => p.id === m.id));
  return [...porPedir, ...extra].sort(porNombre);
}
const ESTADOS_RECETA = { surtido: ['✅ Surtido', 'verde'], falta: ['⏳ Falta surtir', 'ambar'], no: ['❌ No lo recetaron', 'gris'] };
/** Recetado y falta surtir (faltante en farmacia), de todas las citas. */
/** También los marcados directo en el medicamento como «Pendiente de surtir» (sin cita). */
function faltantesPorSurtir(filtro) {
  const deCitas = S.citas.flatMap((c) => Object.entries(c.recetas || {}).filter(([, e]) => e === 'falta')
    .map(([id]) => ({ c, m: S.medicamentos.find((x) => x.id === id) })).filter((x) => x.m));
  const enCitas = new Set(deCitas.map((x) => x.m.id));
  const sueltos = S.medicamentos.filter((m) => m.activo !== false && m.pendienteSurtir > 0 && !enCitas.has(m.id)).map((m) => ({ c: null, m }));
  return [...deCitas, ...sueltos].filter((x) => !filtro || x.m.perfilId === filtro)
    .sort((a, b) => (a.c ? a.c.fecha : a.m.pendienteSurtir) - (b.c ? b.c.fecha : b.m.pendienteSurtir));
}
function tarjetaFaltantes(filtro) {
  const l = faltantesPorSurtir(filtro);
  if (!l.length) return '';
  return `<div class="tarjeta" style="background:var(--ambar-claro);border-color:transparent"><b style="color:var(--ambar)">⏳ Recetados que faltan por surtir</b>
    ${l.map(({ c, m }) => `<div class="fila" style="margin-top:.45rem"><div class="crece"><b>${esc(m.nombre)}</b>${m.dosis ? ` · ${esc(m.dosis)}` : ''}
      <div class="t-chico">${esc(nombreDe(m.perfilId))} · ${c ? `receta del ${esc(fmtFecha(c.fecha))}` : `pendiente desde el ${esc(fmtFecha(m.pendienteSurtir))}`}</div></div>
      <button class="btn chico" data-acc="surtir" data-id="${esc(c ? c.id : '')}" data-med="${esc(m.id)}">Ya lo surtí</button></div>`).join('')}</div>`;
}
/** Cambia el estado de una receta; al marcar «surtido» puede sumar las piezas a las existencias. */
function marcarReceta(c, medId, estado, piezas = 0) {
  const m = S.medicamentos.find((x) => x.id === medId);
  if (c) {
    const recetas = { ...(c.recetas || {}) };
    if (estado == null) delete recetas[medId]; else recetas[medId] = estado;
    guardarReg('citas', c.id, { ...c, recetas });
  }
  if (!m || estado !== 'surtido') return;
  // Al surtir también se quita «Pendiente de surtir» del medicamento, y se suman las piezas
  const cambios = {};
  if (m.pendienteSurtir > 0) cambios.pendienteSurtir = 0;
  if (piezas > 0) { cambios.existencia = (existencia(m)?.restante || 0) + piezas; cambios.existenciaFecha = Date.now(); }
  if (Object.keys(cambios).length) guardarReg('medicamentos', m.id, { ...m, ...cambios });
}
function hojaReceta(c, m, soloSurtir) {
  abrirHoja(m.nombre, `${m.dosis ? `<div class="t-chico">${esc(m.dosis)}</div>` : ''}
    ${soloSurtir ? '' : `<button class="btn ancho" data-r="falta">⏳ Recetado, falta surtir</button>
      <button class="btn ancho" data-r="no">❌ No lo recetaron</button>${(c?.recetas || {})[m.id] ? '<button class="btn ancho" data-r="">Quitar marca</button>' : ''}
      <div class="t-seccion">O si ya lo surtieron</div>`}
    <label class="campo">¿Cuántas te dieron? (opcional, se suman a lo que le queda)<input id="rPz" inputmode="decimal"></label>
    <button class="btn ok ancho" data-r="surtido">✅ Recetado y surtido</button>`, (h) => {
    $$('[data-r]', h).forEach((b) => b.onclick = async () => {
      const e = b.dataset.r || null;
      const pz = parseFloat(String($('#rPz', h).value).replace(/[^\d.,]/g, '').replace(',', '.')) || 0;
      marcarReceta(c, m.id, e, pz);
      await cerrarHoja(); aviso('Guardado');
    });
  });
}

const textoRecetas = (c) => medsPorRecetar(c).map((m) => m.nombre + (m.dosis ? ` (${m.dosis})` : '')).join(', ');

function textoCita(c) {
  const m = medico(c.medicoId);
  const recetas = textoRecetas(c);
  return [
    `Paciente: ${nombreDe(c.perfilId)}`,
    m ? `Médico: ${m.nombre}${m.especialidad ? ' (' + m.especialidad + ')' : ''}` : '',
    m?.telefono ? `Tel: ${m.telefono}` : '',
    (c.checklist || []).length ? `Llevar: ${c.checklist.map((x) => x.texto).join(', ')}` : '',
    c.notas ? `Notas: ${c.notas}` : '',
    recetas ? `Pedir receta de: ${recetas}` : ''
  ].filter(Boolean).join('\n');
}

/** El servidor de Bonmen Systems copia todo a Google Calendar (un calendario por familiar). */
const calendarioAuto = () => !!S.familia?.calendarioAutomatico;
const urlCalendario = (calId) => 'https://calendar.google.com/calendar/u/0/r?cid=' + encodeURIComponent(calId);

function gcalCita(c) {
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Cita: ${nombreDe(c.perfilId)}${c.motivo ? ' · ' + c.motivo : ''}`,
    dates: `${utc(c.fecha)}/${utc(c.fecha + 36e5)}`,
    details: textoCita(c), location: c.lugar || '', ctz: zona()
  });
  return 'https://calendar.google.com/calendar/render?' + p.toString();
}

function icsCita(c) {
  const alarmas = (c.avisos || [60]).map((m) => `BEGIN:VALARM\r\nTRIGGER:-PT${m}M\r\nACTION:DISPLAY\r\nDESCRIPTION:Cita médica\r\nEND:VALARM`).join('\r\n');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bonmen Systems//Salud Familiar//ES', 'BEGIN:VEVENT',
    `UID:cita-${c.id}@saludfamiliar`, `DTSTAMP:${utc(Date.now())}`, `DTSTART:${utc(c.fecha)}`, `DTEND:${utc(c.fecha + 36e5)}`,
    `SUMMARY:${icsTexto(`Cita: ${nombreDe(c.perfilId)}${c.motivo ? ' · ' + c.motivo : ''}`)}`,
    `DESCRIPTION:${icsTexto(textoCita(c))}`, `LOCATION:${icsTexto(c.lugar)}`, alarmas, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  descargar(`Cita_${nombreArchivo(nombreDe(c.perfilId))}_${claveDia(c.fecha)}.ics`, ics, 'text/calendar');
}

// ---------- Frecuencia de los medicamentos: diario, ciertos días de la semana o cada N días
const DIAS_CORTOS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const DIAS_NOMBRE = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const DIAS_ICS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const ORDEN_SEMANA = [1, 2, 3, 4, 5, 6, 0];
const frecuenciaDe = (m) => m.frecuencia === 'dias' && (m.dias || []).length ? 'dias' : m.frecuencia === 'intervalo' && (m.cadaDias || 0) >= 2 ? 'intervalo' : 'diario';
/** ¿Al medicamento le toca el día que empieza en "dia" (medianoche)? */
function tocaEnDia(m, dia) {
  const f = frecuenciaDe(m);
  if (f === 'dias') return m.dias.includes(new Date(dia).getDay());
  if (f === 'intervalo') {
    const ini = inicioDia(m.inicio || dia);
    const n = Math.round((inicioDia(dia) - ini) / 864e5);
    return n >= 0 && n % m.cadaDias === 0;
  }
  return true;
}
// ---- Existencias (misma cuenta que la app y el servidor)
const FRACCIONES = { '¼': 0.25, '½': 0.5, '¾': 0.75, '1½': 1.5, '2½': 2.5 };
function porToma(m) { const c = String(m.dosisCantidad || '').trim(); if (FRACCIONES[c]) return FRACCIONES[c]; const n = parseFloat(c.replace(',', '.')); return n > 0 ? n : 1; }
function tomasPorDia(m) {
  const n = (m.horarios || []).length, f = frecuenciaDe(m);
  return f === 'dias' ? n * m.dias.length / 7 : f === 'intervalo' ? n / m.cadaDias : n;
}
/** { restante, dias } o null si no lleva control de existencias. */
function existencia(m, ahora = Date.now()) {
  if (!(m.existencia > 0) || !m.existenciaFecha || !(m.horarios || []).length) return null;
  let usadas = 0, dia = inicioDia(m.existenciaFecha);
  for (let i = 0; i < 800 && dia <= ahora; i++, dia = sumarDias(dia, 1)) {
    if (m.inicio && inicioDia(m.inicio) > dia) continue;
    if (m.fin && inicioDia(m.fin) < dia) break;
    if (!tocaEnDia(m, dia)) continue;
    for (const h of m.horarios) { const t = dia + minutosDe(h) * 6e4; if (t > m.existenciaFecha && t <= ahora) usadas++; }
  }
  const restante = Math.max(0, m.existencia - usadas * porToma(m));
  const diario = porToma(m) * tomasPorDia(m);
  return { restante: Math.round(restante * 100) / 100, dias: diario > 0 ? Math.floor(restante / diario) : 999 };
}
const fmtNum = (n) => String(Math.round(n * 100) / 100);
function etiquetaExistencia(m) {
  const ex = m.activo !== false && existencia(m); if (!ex) return '';
  const cls = ex.restante <= 0 ? 'rojo' : ex.dias <= (m.avisoDias || 7) ? 'ambar' : 'gris';
  return `<span class="eti ${cls}">${ex.restante <= 0 ? 'Se acabó' : `Quedan ${fmtNum(ex.restante)} · ${ex.dias} día${ex.dias === 1 ? '' : 's'}`}</span>`;
}

/** Horarios cada N horas a partir de la primera toma: ('07:30', 8) → 07:30, 15:30, 23:30. */
function horariosCada(primera, horas) {
  const ini = minutosDe(primera);
  return Array.from({ length: Math.floor(24 / horas) }, (_, k) => (ini + k * horas * 60) % 1440).sort((a, b) => a - b)
    .map((x) => `${pad(Math.floor(x / 60))}:${pad(x % 60)}`);
}

function textoFrecuencia(m) {
  const f = frecuenciaDe(m);
  if (f === 'dias') return m.dias.length === 7 ? 'diario' : ORDEN_SEMANA.filter((d) => m.dias.includes(d)).map((d) => DIAS_NOMBRE[d]).join(', ');
  if (f === 'intervalo') return m.cadaDias === 7 ? 'cada semana' : `cada ${m.cadaDias} días`;
  return 'diario';
}

function primeraToma(m, h) {
  let dia = Math.max(inicioDia(Date.now()), m.inicio ? inicioDia(m.inicio) : 0);
  for (let i = 0; i < 400; i++, dia = sumarDias(dia, 1)) {
    const t = dia + minutosDe(h) * 6e4;
    if (t >= Date.now() && tocaEnDia(m, dia)) return t;
  }
  return dia + minutosDe(h) * 6e4;
}
function reglaMed(m) {
  const f = frecuenciaDe(m);
  const base = f === 'dias' ? `RRULE:FREQ=WEEKLY;BYDAY=${ORDEN_SEMANA.filter((d) => m.dias.includes(d)).map((d) => DIAS_ICS[d]).join(',')}`
    : f === 'intervalo' ? `RRULE:FREQ=DAILY;INTERVAL=${m.cadaDias}` : 'RRULE:FREQ=DAILY';
  return base + (m.fin ? `;UNTIL=${utc(sumarDias(inicioDia(m.fin), 1) - 1000)}` : '');
}

function gcalMed(m, h) {
  const t = primeraToma(m, h);
  const p = new URLSearchParams({
    action: 'TEMPLATE', text: `💊 ${m.nombre} · ${nombreDe(m.perfilId)}`,
    dates: `${utc(t)}/${utc(t + 10 * 6e4)}`, details: [m.dosis, m.indicaciones].filter(Boolean).join('\n'),
    recur: reglaMed(m), ctz: zona()
  });
  return 'https://calendar.google.com/calendar/render?' + p.toString();
}

function icsMed(m) {
  const eventos = (m.horarios || []).map((h) => {
    const t = primeraToma(m, h);
    return ['BEGIN:VEVENT', `UID:med-${m.id}-${h.replace(':', '')}@saludfamiliar`, `DTSTAMP:${utc(Date.now())}`,
      `DTSTART:${utc(t)}`, `DTEND:${utc(t + 10 * 6e4)}`, reglaMed(m),
      `SUMMARY:${icsTexto(`${m.nombre} · ${nombreDe(m.perfilId)}`)}`, `DESCRIPTION:${icsTexto([m.dosis, m.indicaciones].filter(Boolean).join(' · '))}`,
      'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:Hora del medicamento', 'END:VALARM', 'END:VEVENT'].join('\r\n');
  });
  if (!eventos.length) { aviso('Agrega al menos un horario'); return; }
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bonmen Systems//Salud Familiar//ES', ...eventos, 'END:VCALENDAR'].join('\r\n');
  descargar(`Medicamento_${nombreArchivo(m.nombre)}.ics`, ics, 'text/calendar');
}

function waCita(c) {
  const m = medico(c.medicoId);
  const txt = [`🏥 *Cita médica*`, `👤 ${nombreDe(c.perfilId)}`, c.motivo ? `🩺 ${c.motivo}` : '', m ? `👨‍⚕️ ${m.nombre}` : '',
    `📅 ${fmtFechaHora(c.fecha)} h`, c.lugar ? `📍 ${c.lugar}` : '', textoRecetas(c) ? `💊 Pedir receta de: ${textoRecetas(c)}` : '',
    (c.checklist || []).length ? `📋 Llevar: ${c.checklist.map((x) => x.texto).join(', ')}` : '', c.notas ? `📝 ${c.notas}` : '']
    .filter(Boolean).join('\n');
  abrirExterno('https://wa.me/?text=' + encodeURIComponent(txt));
}

// ======================================================================= Avisos en el navegador (con la app abierta)

const LS = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('sf_' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('sf_' + k, JSON.stringify(v)); } catch { /* sin espacio */ } }
};

async function notificar(titulo, cuerpo, etiqueta) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) { await reg.showNotification(titulo, { body: cuerpo, icon: 'icon-192.png', badge: 'icon-192.png', tag: etiqueta }); return true; }
    new Notification(titulo, { body: cuerpo, icon: 'icon-192.png' }); return true;
  } catch { return false; }
}

/** Si alguien ya marcó todas las tomas de un aviso (aquí, en la app o por WhatsApp), el aviso se quita solo. */
async function quitarAvisosTomados() {
  const abiertos = LS.get('avisosMeds', {});
  const claves = Object.keys(abiertos);
  if (!claves.length) return;
  const tomadas = new Set(S.tomas.map((t) => idToma(t.medId, t.dia, t.hora)));
  let reg = null;
  try { reg = await navigator.serviceWorker?.getRegistration(); } catch { /* sin service worker */ }
  let cambio = false;
  for (const k of claves) {
    const a = abiertos[k];
    const viejo = Date.now() - (a.t || 0) > 24 * 3600e3;
    if (viejo || (a.tomas || []).every((id) => tomadas.has(id))) {
      if (reg && !viejo) { try { (await reg.getNotifications({ tag: k })).forEach((n) => n.close()); } catch { /* nada */ } }
      delete abiertos[k]; cambio = true;
    }
  }
  if (cambio) LS.set('avisosMeds', abiertos);
}

function revisarAvisos() {
  if (!S.fid) return;
  quitarAvisosTomados();
  const ahora = Date.now(), ventana = 3 * 6e4;
  const filtro = LS.get('perfilesAvisos', []);
  const aplica = (pid) => !filtro.length || filtro.includes(pid);
  const hechos = new Set(LS.get('avisados', []));
  const nuevos = [];
  for (const c of S.citas) {
    if (c.estado !== 'Programada' || !aplica(c.perfilId)) continue;
    for (const min of c.avisos || []) {
      const t = c.fecha - min * 6e4, k = `c_${c.id}_${min}`;
      if ((c.avisosVistos || []).includes(`${c.fecha}_${min}`)) continue; // ya le dieron «Entendido» en un celular
      if (t <= ahora && t > ahora - ventana && !hechos.has(k)) {
        nuevos.push(k);
        notificar(`Cita de ${nombreDe(c.perfilId)}`, [fmtFechaHora(c.fecha), c.motivo, c.lugar].filter(Boolean).join(' · '), k);
      }
    }
  }
  const hoy = inicioDia(ahora), dia = claveDia(hoy);
  // Mis fichas suenan a su hora; las de otros familiares solo si no las marcan a tiempo
  const uid = S.usuario?.uid, retraso = LS.get('retrasoOtros', 15);
  const mias = new Set(S.perfiles.filter((p) => (p.cuentas || []).includes(uid)).map((p) => p.id));
  const tomadas = new Set(S.tomas.map((t) => idToma(t.medId, t.dia, t.hora)));
  // Un solo aviso por familiar y hora, con los medicamentos que nadie ha marcado
  const grupos = new Map();
  for (const m of S.medicamentos) {
    if (!m.activo || !aplica(m.perfilId)) continue;
    if (enPausa(m)) continue; // pendiente de surtir: no lo tiene, no se recuerda
    if (m.inicio && inicioDia(m.inicio) > hoy) continue;
    if (m.fin && inicioDia(m.fin) < hoy) continue;
    if (!tocaEnDia(m, hoy)) continue;
    for (const h of m.horarios || []) {
      if (tomadas.has(idToma(m.id, dia, h))) continue; // ya la marcaron
      const k = `${m.perfilId}|${h}`;
      if (!grupos.has(k)) grupos.set(k, { perfilId: m.perfilId, h, meds: [] });
      grupos.get(k).meds.push(m);
    }
  }
  for (const g of grupos.values()) {
    const ajeno = !mias.has(g.perfilId), r = ajeno ? retraso : 0;
    const t = hoy + (minutosDe(g.h) + r) * 6e4, k = `g_${g.perfilId}_${dia}_${g.h}`;
    if (t <= ahora && t > ahora - ventana && !hechos.has(k)) {
      nuevos.push(k);
      const n = g.meds.length, quien = nombreDe(g.perfilId);
      const titulo = ajeno && r ? `⚠️ ${quien} no ha marcado ${n === 1 ? 'su medicamento' : n + ' medicamentos'} de las ${hora12(g.h)}` : `💊 ${quien} · ${hora12(g.h)}${n > 1 ? ` · ${n} medicamentos` : ''}`;
      notificar(titulo, g.meds.sort(porNombre).map((m) => (n > 1 ? '• ' : '') + [m.nombre, m.dosis, m.indicaciones, m.pendienteSurtir > 0 ? '⏳ pendiente de surtir' : ''].filter(Boolean).join(' · ')).join('\n'), k);
      // Se recuerda qué tomas lleva el aviso, para quitarlo solo si alguien las marca
      const abiertos = LS.get('avisosMeds', {});
      abiertos[k] = { tomas: g.meds.map((m) => idToma(m.id, dia, g.h)), t: ahora };
      LS.set('avisosMeds', abiertos);
    }
  }
  if (nuevos.length) LS.set('avisados', [...hechos, ...nuevos].slice(-400));
}

// ======================================================================= Hojas (formularios emergentes) y botón Atrás

const hojas = [];
function abrirHoja(titulo, cuerpo, alMontar) {
  const fondo = document.createElement('div');
  fondo.className = 'hoja-fondo';
  fondo.innerHTML = `<div class="hoja" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
    <div class="hoja-cab"><h2>${esc(titulo)}</h2><button class="cerrar" data-cerrar-hoja aria-label="Cerrar">${I('cerrar', '')}</button></div>
    <div class="hoja-cuerpo">${cuerpo}</div></div>`;
  document.body.appendChild(fondo);
  hojas.push(fondo);
  history.pushState({ hoja: hojas.length }, '', location.hash || '#inicio');
  fondo.addEventListener('click', (e) => { if (e.target === fondo || e.target.closest('[data-cerrar-hoja]')) cerrarHoja(); });
  alMontar?.(fondo);
  return fondo;
}
let alCerrarHoja = null;
function cerrarHoja() {
  return new Promise((ok) => { alCerrarHoja = ok; history.back(); });
}
window.addEventListener('popstate', () => {
  const nivel = history.state?.hoja || 0;
  while (hojas.length > nivel) hojas.pop().remove();
  if (alCerrarHoja) { const f = alCerrarHoja; alCerrarHoja = null; setTimeout(f, 0); }
  leerRuta();
});
async function confirmar(titulo, texto, boton = 'Borrar', cancelar = 'Cancelar') {
  return new Promise((ok) => {
    let res = false;
    const estilo = ['Borrar', 'Quitar', 'Sacar', 'Salir'].includes(boton) ? 'peligro' : 'pri';
    const hoja = abrirHoja(titulo, `<p>${esc(texto)}</p><div class="fila"><button class="btn crece" data-cerrar-hoja>${esc(cancelar)}</button><button class="btn crece ${estilo}" id="si">${esc(boton)}</button></div>`, (h) => {
      $('#si', h).onclick = async () => { res = true; await cerrarHoja(); ok(true); };
    });
    const vigilar = () => {
      if (res) return;
      if (!document.body.contains(hoja)) ok(false); else window.addEventListener('popstate', vigilar, { once: true });
    };
    window.addEventListener('popstate', vigilar, { once: true });
  });
}

// ======================================================================= Arranque

function pantallaCompleta(html) { raiz.innerHTML = `<div class="centro">${html}</div>`; }

async function iniciar() {
  const host = location.hostname;
  if (dominiosPermitidos.length && !dominiosPermitidos.includes(host)) {
    pantallaCompleta(`<div class="acceso" style="text-align:center">${I('candado', 'logo')}<h2>Copia no autorizada</h2><p>${esc(AVISO_LEGAL)}</p><p>Usa la versión original de Bonmen Systems.</p></div>`);
    return;
  }
  const prueba = new URLSearchParams(location.search).has('prueba') && ['localhost', '127.0.0.1'].includes(host);
  if (prueba) {
    D = (await import('./datos-prueba.js')).crearDatosPrueba();
  } else if (!firebaseConfig.apiKey || firebaseConfig.apiKey.includes('PEGA_AQUI')) {
    pantallaCompleta(`<div class="acceso">${LOGO}<h2>Falta configurar Firebase</h2><p>Abre <b>config.js</b> y pega la configuración web de tu proyecto de Firebase. Los pasos vienen en LEEME.md.</p>${PIE}</div>`);
    return;
  } else {
    try {
      D = (await import('./datos-firebase.js')).crearDatos(firebaseConfig);
    } catch (e) {
      pantallaCompleta(`<div class="acceso">${LOGO}<h2>Sin conexión</h2><p>La primera vez necesitas internet para cargar la app.</p><button class="btn pri" onclick="location.reload()">Reintentar</button></div>`);
      return;
    }
  }
  if ('serviceWorker' in navigator && !prueba) navigator.serviceWorker.register('sw.js').catch(() => {});
  D.alCambiarUsuario(async (u) => {
    S.usuario = u;
    if (S.quitarAut) { S.quitarAut(); S.quitarAut = null; S.autorizados = null; }
    if (!u) { activarFamilia(null); S.cargando = false; pintar(); return; }
    // Solo los dueños (Bonmen Systems) pueden leer la lista de autorizados; a los demás no les llega nada
    S.quitarAut = D.escucharAutorizados((a) => {
      S.autorizados = a;
      if (S.vista === 'ajustes') pintarVista();
    });
    S.cargando = true;
    const local = LS.get('familia_' + u.uid, null);
    if (local) { activarFamilia(local); S.cargando = false; pintar(); }
    try {
      const datos = await D.leerUsuario(u.uid);
      if (datos.nombre) S.usuario.nombre = datos.nombre;
      const f = datos.familiaId || null;
      if (f !== S.fid && (f || !local)) activarFamilia(f);
    } catch (e) { console.warn(e); }
    S.cargando = false;
    pintar();
  });
  setInterval(revisarAvisos, 30000);
  setInterval(() => { if (S.fid && !hojas.length && !document.activeElement?.matches('input,textarea,select')) pintarVista(); }, 60000);
}

let esperaCelular = null;
function activarFamilia(fid) {
  dejarDeEscuchar?.(); dejarDeEscuchar = null;
  S.fid = fid; S.familia = null; S.esAdmin = false; S.celular = 'revisando'; S.dispositivos = [];
  clearTimeout(esperaCelular);
  esperaCelular = setTimeout(() => { if (S.celular === 'revisando') { S.celular = 'error'; pintar(); } }, 6000);
  for (const c of ['perfiles', 'medicos', 'citas', 'medicamentos', 'mediciones', 'documentos', 'tomas', 'vacunas', 'gastos']) S[c] = [];
  if (S.usuario) LS.set('familia_' + S.usuario.uid, fid);
  if (!fid) return;
  let t;
  dejarDeEscuchar = D.escuchar(fid, S.usuario.uid, (c, datos) => {
    if (c === 'sinAcceso') {
      aviso('Ya no tienes acceso a este grupo familiar');
      activarFamilia(null); location.hash = ''; pintar(); return;
    }
    if (c === 'celular') { const antes = S.celular; S.celular = datos; if (antes !== datos) pintar(); return; }
    if (c === 'rol') S.esAdmin = datos; else S[c] = datos;
    if (c === 'familia' && datos) revisarMiCuenta(datos);
    clearTimeout(t); t = setTimeout(() => { pintarVista(); revisarAvisos(); sincronizarCuentas(); }, 60);
  }, (e) => console.warn('Error al sincronizar', e));
}

/** Anota tu nombre y correo en el grupo y, si eres el creador, borra el antiguo código de administrador. */
let anotado = '', codigoRetirado = '';
function revisarMiCuenta(f) {
  const u = S.usuario; if (!u || !(f.miembros || []).includes(u.uid)) return;
  const nombre = u.nombre || nombreRegistro || '', email = u.email || '';
  const yo = f.miembrosInfo?.[u.uid];
  const clave = `${f.id}|${nombre}|${email}`;
  if ((nombre || email) && (yo?.nombre !== nombre || yo?.email !== email) && anotado !== clave) {
    anotado = clave;
    D.anotarme(f.id, u.uid, nombre, email).catch((e) => console.warn('No se anotó la cuenta', e));
  }
  if (f.codigo && f.creador === u.uid && codigoRetirado !== f.codigo) {
    codigoRetirado = f.codigo;
    D.retirarCodigoAdmin(f.id, f.codigo).catch((e) => console.warn('No se retiró el código de administrador', e));
  }
}

/** Solo el administrador: si cambió quién tiene acceso a un familiar, actualiza sus registros. */
const ajustesEnviados = new Set();
function sincronizarCuentas() {
  if (!S.esAdmin || !S.fid) return;
  for (const c of D.COLECCIONES_PERSONALES) {
    for (const r of S[c]) {
      const esperado = cuentasDe(r.perfilId);
      const actual = [...(r.cuentas || [])].sort();
      if (esperado.join(',') === actual.join(',')) continue;
      const k = `${c}/${r.id}:${esperado.join(',')}`;
      if (ajustesEnviados.has(k)) continue;
      ajustesEnviados.add(k);
      D.ajustarCuentas(S.fid, c, r.id, esperado);
    }
  }
}

// ======================================================================= Pintado general

let modo = '';
function pintar() {
  const nuevo = S.cargando && !S.fid ? 'cargando' : !S.usuario ? 'acceso' : !S.fid ? 'familia'
    : S.celular === 'pendiente' ? 'espera' : S.celular === 'revisando' ? 'cargando' : 'app';
  if (nuevo === 'espera') {
    modo = nuevo;
    pantallaCompleta(`<div class="acceso" style="text-align:center">${I('candado', 'logo')}<h2>Este equipo espera aprobación</h2>
      <p>Por seguridad, el administrador del grupo aprueba cada celular o navegador nuevo. Ya le avisamos; en cuanto lo apruebe, la app se abre sola.</p>
      <div class="tarjeta" style="text-align:left"><b>${esc(D.nombreCelular?.() || 'Este equipo')}</b><div class="t-chico">${esc(S.usuario?.email || '')}</div></div>
      <button class="btn" id="espSalir" style="margin-top:1rem">Cerrar sesión</button>${PIE}</div>`);
    $('#espSalir').onclick = () => ACC.cerrarSesion();
    return;
  }
  if (nuevo === 'cargando') { modo = nuevo; pantallaCompleta('<p>Cargando…</p>'); return; }
  if (nuevo === 'acceso') { if (modo !== 'acceso') pintarAcceso(); modo = nuevo; return; }
  if (nuevo === 'familia') { if (modo !== 'familia') pintarFamiliaInicial(); modo = nuevo; return; }
  if (modo !== 'app') {
    raiz.innerHTML = `<div class="app"><header class="barra" id="cab"></header><main id="main"></main><button class="fab oculto" id="fab"></button>
      <nav class="inferior" id="nav">${[['inicio', 'home', 'Inicio'], ['citas', 'evento', 'Citas'], ['meds', 'pastilla', 'Medicinas'], ['familia', 'grupo', 'Familia'], ['mas', 'mas', 'Más']]
        .map(([v, i, t]) => `<button data-ir="${v}"><span class="pil">${I(i, '')}</span>${t}</button>`).join('')}</nav></div>`;
    modo = 'app';
    leerRuta(true);
  }
  pintarVista();
}

function leerRuta(forzar) {
  const [v, p] = (location.hash.slice(1) || 'inicio').split('/');
  if (forzar || v !== S.vista || (p || '') !== S.param) {
    S.vista = v || 'inicio'; S.param = decodeURIComponent(p || '');
    if (modo === 'app') { pintarVista(); window.scrollTo(0, 0); }
  }
}
const ir = (v, p) => { location.hash = p ? `${v}/${encodeURIComponent(p)}` : v; };

const VISTAS = {};
const PRINCIPALES = ['inicio', 'citas', 'meds', 'familia', 'mas'];

function pintarVista() {
  if (modo !== 'app') return;
  const main = $('#main'); if (!main) return;
  const fn = VISTAS[S.vista] || VISTAS.inicio;
  // Conservar el foco del buscador al repintar
  const act = document.activeElement; const idAct = act?.id && main.contains(act) ? act.id : null;
  const sel = idAct ? [act.selectionStart, act.selectionEnd] : null;
  const r = fn();
  const urgentes = S.citas.filter((c) => c.estado === 'Programada' && c.fecha > Date.now() && c.fecha - Date.now() < 864e5);
  $('#cab').innerHTML = `${r.atras ? `<button class="btn-icono" data-atras aria-label="Atrás">${I('atras', '')}</button>` : ''}
    <h1>${esc(r.titulo)}${r.sub ? `<span class="sub">${esc(r.sub)}</span>` : ''}</h1>
    <button class="btn-icono" data-acc="proximas24" aria-label="Citas en las próximas 24 horas">${I('campana', '')}${urgentes.length ? `<span class="punto">${urgentes.length}</span>` : ''}</button>`;
  main.innerHTML = r.html + PIE;
  const fab = $('#fab');
  if (r.fab) { fab.classList.remove('oculto'); fab.innerHTML = `${I('add', '')}${esc(r.fab[0])}`; fab.dataset.fab = r.fab[1]; }
  else fab.classList.add('oculto');
  const principal = PRINCIPALES.includes(S.vista) ? S.vista : ({ perfil: 'familia', medicos: 'mas', docs: 'mas', vacunas: 'mas', gastos: 'mas', ajustes: 'mas', acerca: 'mas' }[S.vista] || '');
  $$('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.ir === principal));
  if (idAct) { const n = document.getElementById(idAct); if (n) { n.focus(); try { n.setSelectionRange(...sel); } catch { /* */ } } }
}

// ======================================================================= Acceso

function pintarAcceso() {
  let registro = false;
  const dibujar = () => {
    pantallaCompleta(`<form class="acceso" id="facc" novalidate>${LOGO}
      <h2 style="text-align:center;margin:0">Salud Familiar</h2>
      <p style="text-align:center;margin:0" class="t-chico">Citas, medicamentos y estudios de toda tu familia, sincronizados en cada celular.</p>
      <div class="tabs"><button type="button" class="${registro ? '' : 'on'}" data-t="0">Entrar</button><button type="button" class="${registro ? 'on' : ''}" data-t="1">Crear cuenta</button></div>
      ${registro ? `<label class="campo">Tu nombre<input id="anom" autocomplete="name" required></label>` : ''}
      <label class="campo">Correo electrónico<input id="amail" type="email" autocomplete="email" required></label>
      <label class="campo">Contraseña (mínimo 6)<input id="aclave" type="password" autocomplete="${registro ? 'new-password' : 'current-password'}" required></label>
      <div class="error" id="aerr"></div>
      <button class="btn pri ancho" id="aok">${registro ? 'Crear cuenta' : 'Entrar'}</button>
      ${registro ? '' : `<button type="button" class="btn ancho" id="arec">Olvidé mi contraseña</button>`}
      ${PIE}</form>`);
    $$('.tabs button').forEach((b) => b.onclick = () => { registro = b.dataset.t === '1'; dibujar(); });
    $('#arec')?.addEventListener('click', async () => {
      const email = $('#amail').value;
      if (!email) { $('#aerr').textContent = 'Escribe tu correo para enviarte el enlace.'; return; }
      try { await D.recuperar(email); $('#aerr').textContent = 'Te enviamos un correo para cambiar tu contraseña.'; }
      catch (e) { $('#aerr').textContent = traducirError(e); }
    });
    $('#facc').onsubmit = async (e) => {
      e.preventDefault();
      const nombre = $('#anom')?.value || '', email = $('#amail').value, clave = $('#aclave').value;
      if (!email || clave.length < 6 || (registro && !nombre.trim())) { $('#aerr').textContent = 'Completa todos los datos (contraseña de al menos 6 caracteres).'; return; }
      $('#aok').disabled = true; $('#aerr').textContent = '';
      try { if (registro) { nombreRegistro = nombre.trim(); await D.registrar(nombre, email, clave); if (S.usuario && !S.usuario.nombre) S.usuario.nombre = nombreRegistro; } else await D.entrar(email, clave); }
      catch (err) { $('#aerr').textContent = traducirError(err); $('#aok').disabled = false; }
    };
  };
  dibujar();
}

function pintarFamiliaInicial() {
  pantallaCompleta(`<div class="acceso">${LOGO}
    <h2 style="text-align:center;margin:0">Tu grupo familiar</h2>
    <p class="t-chico" style="text-align:center;margin:0">Para compartir la información, todos deben estar en el mismo grupo.</p>
    <form class="tarjeta" id="fcrear" style="display:flex;flex-direction:column;gap:.7rem">
      <div class="t-titulo">Crear un grupo nuevo</div>
      <label class="campo">Nombre del grupo<input id="fnom" placeholder="Familia Bonilla" required></label>
      <button class="btn pri">Crear grupo</button></form>
    <form class="tarjeta" id="funir" style="display:flex;flex-direction:column;gap:.7rem">
      <div class="t-titulo">Unirme con un código</div>
      <div class="t-chico">Escribe el código que te mandó el administrador del grupo.</div>
      <label class="campo">Código personal<input id="fcod" maxlength="8" autocapitalize="characters" style="text-transform:uppercase;letter-spacing:.2em" required></label>
      <button class="btn pri">Unirme</button></form>
    <div class="error" id="ferr"></div>
    <button class="btn" id="fsalir">Cerrar sesión</button>${PIE}</div>`);
  const ejecutar = async (fn) => {
    $('#ferr').textContent = ''; $$('.acceso button').forEach((b) => b.disabled = true);
    try { const fid = await fn(); activarFamilia(fid); pintar(); }
    catch (e) { $('#ferr').textContent = traducirError(e); $$('.acceso button').forEach((b) => b.disabled = false); }
  };
  $('#fcrear').onsubmit = (e) => { e.preventDefault(); const n = $('#fnom').value.trim(); if (n) ejecutar(() => D.crearFamilia(S.usuario.uid, S.usuario.email, n, S.usuario.nombre || nombreRegistro || S.usuario.email)); };
  $('#funir').onsubmit = (e) => { e.preventDefault(); const c = $('#fcod').value.trim(); if (c.length >= 6 && c.length <= 8) ejecutar(() => D.unirse(S.usuario.uid, S.usuario.email, S.usuario.nombre || nombreRegistro || '', c)); else $('#ferr').textContent = 'El código tiene 8 caracteres (los anteriores, 6).'; };
  $('#fsalir').onclick = () => D.salir();
}

// ======================================================================= Piezas reutilizables

const chipsPerfiles = (sel, acc = 'filtro') => `<div class="chips">
  <button class="chip ${sel ? '' : 'on'}" data-acc="${acc}" data-id="">Todos</button>
  ${[...S.perfiles].sort(porNombre).map((p) => `<button class="chip ${sel === p.id ? 'on' : ''}" data-acc="${acc}" data-id="${esc(p.id)}"><span class="av" style="--color:${esc(p.color || '#0B5FA5')}">${esc(iniciales(p.nombre))}</span>${esc((p.nombre || '').split(' ')[0])}</button>`).join('')}
</div>`;

const opcionesPerfiles = (sel) => [...S.perfiles].sort(porNombre).map((p) => `<option value="${esc(p.id)}" ${p.id === sel ? 'selected' : ''}>${esc(p.nombre)}${p.parentesco ? ` (${esc(p.parentesco)})` : ''}</option>`).join('');
const opcionesMedicos = (sel) => `<option value="">— Sin médico —</option>` + [...S.medicos].sort(porNombre).map((m) => `<option value="${esc(m.id)}" ${m.id === sel ? 'selected' : ''}>${esc(m.nombre)}${m.especialidad ? ` (${esc(m.especialidad)})` : ''}</option>`).join('');

/** Candado de Bonmen Systems: quién puede crear familias y qué familias atiende el servidor (solo lo ven los dueños). */
function panelAutorizados() {
  const a = S.autorizados || {};
  const fams = Object.entries(a.familias || {}).sort((x, y) => String(x[1]).localeCompare(String(y[1])));
  const bloq = a.bloqueadas || {};
  return `<div class="t-seccion">Autorizaciones · Bonmen Systems</div>
    <div class="tarjeta" style="display:flex;flex-direction:column;gap:.5rem">
      <div class="t-chico">Solo estas cuentas pueden crear su propia familia. Quien no esté aquí solo puede entrar con el código personal que le dé un administrador.</div>
      ${(a.duenos || []).map((e) => `<div class="fila"><span class="crece">${esc(e)}</span><span class="eti azul">Dueño</span></div>`).join('')}
      ${(a.correos || []).map((e) => `<div class="fila"><span class="crece">${esc(e)}</span><button class="btn chico" data-acc="quitarAut" data-id="${esc(e)}">Quitar</button></div>`).join('') || '<div class="t-chico">Aún no autorizas a nadie más.</div>'}
      <form id="fAut" class="fila" style="gap:.5rem"><input id="autCorreo" type="email" placeholder="correo@gmail.com" class="crece" style="padding:.5rem;border:1px solid var(--borde);border-radius:10px;background:var(--sup);color:var(--txt)"><button class="btn chico pri">Autorizar</button></form>
      <div style="font-weight:600;margin-top:.4rem">Familias que atiende el servidor</div>
      <div class="t-chico">Solo estas reciben WhatsApp, correos y Google Calendar. «Dejar de atender» no borra sus datos.</div>
      ${fams.map(([fid, n]) => `<div class="fila"><span class="crece${bloq[fid] ? ' tachado' : ''}">${esc(n)}${fid === S.fid ? ' <span class="t-chico">(la tuya)</span>' : ''}</span>
        ${fid === S.fid ? '' : `<button class="btn chico" data-acc="bloquearFam" data-id="${esc(fid)}" data-v="${bloq[fid] ? '' : '1'}">${bloq[fid] ? 'Volver a atender' : 'Dejar de atender'}</button>`}</div>`).join('')}
    </div>`;
}

/** ¿Irá a la cita? Vale solo para la fecha en que se respondió (si la cambian, se vuelve a preguntar). */
const asistenciaDe = (c) => (c.asistenciaCita === c.fecha ? c.asistencia || '' : '');
function filaAsistencia(c, editable) {
  const a = asistenciaDe(c);
  if (!editable) return a === 'confirmada' ? '<div><span class="eti verde">✅ Asistencia confirmada</span></div>'
    : a === 'no' ? '<div><span class="eti rojo">❌ No podrá ir</span></div>' : '';
  const b = (v, t, cls) => `<button class="eti ${a === v ? cls : 'azul'}" style="border:0;cursor:pointer;${a && a !== v ? 'opacity:.55' : ''}" data-acc="asistencia" data-id="${esc(c.id)}" data-v="${v}">${t}</button>`;
  return `<div class="fila" style="gap:.4rem;margin-top:.2rem">${b('confirmada', '✅ Irá', 'verde')}${b('no', '❌ No podrá ir', 'rojo')}${a ? '' : '<span class="t-chico">¿Irá a la cita?</span>'}</div>`;
}

function tarjetaCita(c, completa = true) {
  const m = medico(c.medicoId);
  const [cuentaTxt, cuentaCls] = cuenta(c.fecha);
  const lista = c.checklist || [];
  const hechos = lista.filter((x) => x.hecho).length;
  const prog = c.estado === 'Programada';
  return `<article class="tarjeta franja" style="--color:${esc(colorDe(c.perfilId))}">
    <div class="fila arriba">
      <span class="av ch" style="--color:${esc(colorDe(c.perfilId))}">${esc(iniciales(nombreDe(c.perfilId)))}</span>
      <div class="crece"><div class="t-chico">${esc(nombreDe(c.perfilId))}</div>
        <div class="t-titulo">${esc(c.motivo || 'Cita médica')}</div></div>
      ${prog ? `<span class="eti ${cuentaCls}">${cuentaTxt}</span>` : `<span class="eti ${c.estado === 'Cancelada' ? 'rojo' : 'verde'}">${esc(c.estado)}</span>`}
    </div>
    <div style="margin-top:.5rem;display:flex;flex-direction:column;gap:.2rem">
      <div>${I('evento')} ${esc(fmtFechaHora(c.fecha))}</div>
      ${prog ? filaAsistencia(c, completa) : ''}
      ${m ? `<div class="t-chico">${I('hospital')} ${esc(m.nombre)}${m.especialidad ? ' · ' + esc(m.especialidad) : ''}</div>` : ''}
      ${c.lugar ? `<a href="${esc(urlMapa(c.lugar))}" target="_blank" rel="noopener" class="t-chico">${I('lugar')} ${esc(c.lugar)}</a>` : ''}
    </div>
    ${completa && prog && lista.length ? `<div class="caja" style="margin-top:.6rem">
      <div class="fila"><span class="crece" style="font-weight:600">Preparación</span><span class="t-chico">${hechos}/${lista.length} listos</span></div>
      <div class="progreso"><div style="width:${Math.round((hechos / lista.length) * 100)}%"></div></div>
      ${lista.map((x, i) => `<label class="check"><input type="checkbox" data-cambio="checkCita" data-id="${esc(c.id)}" data-i="${i}" ${x.hecho ? 'checked' : ''}><span class="${x.hecho ? 'tachado' : ''}">${esc(x.texto)}</span></label>`).join('')}
    </div>` : ''}
    ${recetasDeCita(c).length ? `<div class="caja" style="margin-top:.5rem;background:var(--ambar-claro)"><b>💊 ${prog ? 'Pedir receta de:' : 'Recetas de esta consulta:'}</b>
      ${completa ? '<div class="t-chico">Toca el estado de cada uno: surtido, falta surtir o no lo recetaron.</div>' : ''}
      ${recetasDeCita(c).map((x) => { const e = (c.recetas || {})[x.id]; const [t, cls] = ESTADOS_RECETA[e] || ['Marcar', 'azul'];
        return `<div class="fila" style="padding:.15rem 0"><span class="crece">• ${esc(x.nombre)}${x.dosis ? ` <span class="t-chico">${esc(x.dosis)}</span>` : ''}</span>
          ${completa ? `<button class="eti ${cls}" style="border:0;cursor:pointer" data-acc="receta" data-id="${esc(c.id)}" data-med="${esc(x.id)}">${t}</button>` : (e && ESTADOS_RECETA[e] ? `<span class="eti ${cls}">${t}</span>` : '')}</div>`; }).join('')}</div>` : ''}
    ${completa && c.notas ? `<div class="caja" style="margin-top:.5rem"><b>Notas:</b> ${esc(c.notas)}</div>` : ''}
    ${completa && c.diagnostico ? `<div class="caja" style="margin-top:.5rem"><b>Diagnóstico:</b> ${esc(c.diagnostico)}</div>` : ''}
    ${completa && c.indicaciones ? `<div class="caja" style="margin-top:.5rem;background:var(--sec-claro)"><b>Indicaciones:</b> ${esc(c.indicaciones)}</div>` : ''}
    ${completa ? `<div class="acciones">
      ${prog ? `<button class="btn chico ok" data-acc="completar" data-id="${esc(c.id)}">${I('ok')}Completar</button>
        ${calendarioAuto() ? '' : `<a class="btn chico" href="${esc(gcalCita(c))}" target="_blank" rel="noopener" title="Crear alarma en Google Calendar">${I('alarma')}Alarma</a>`}
        <button class="btn chico" data-acc="icsCita" data-id="${esc(c.id)}" title="Descargar para tu calendario">${I('bajar')}.ics</button>`
      : `<button class="btn chico" data-acc="seguimiento" data-id="${esc(c.id)}">${I('add')}Seguimiento</button>`}
      ${telCitas(m) ? `<a class="btn chico" href="${esc(urlTel(telCitas(m)))}">${I('tel')}${m.agendaTelefono ? 'Llamar a recepción' : 'Llamar'}</a>` : ''}
      <button class="btn chico" data-acc="waCita" data-id="${esc(c.id)}">${I('chat')}WhatsApp</button>
      <button class="btn chico" data-acc="cita" data-id="${esc(c.id)}">${I('editar')}Editar</button>
    </div>` : ''}
  </article>`;
}

function tarjetaMed(m) {
  return `<article class="tarjeta franja click" style="--color:${esc(colorDe(m.perfilId))}" data-acc="med" data-id="${esc(m.id)}">
    <div class="fila"><span style="color:var(--sec)">${I('pastilla')}</span>
      <div class="crece"><div class="t-titulo">${esc(m.nombre)}${m.dosis ? ` · <span style="font-weight:400">${esc(m.dosis)}</span>` : ''}</div>
      <div class="t-chico">${esc(nombreDe(m.perfilId))}${(m.horarios || []).length ? ' · ' + [...m.horarios].sort().map(hora12).join(', ') + ' · ' + esc(textoFrecuencia(m)) : ''}${m.fin ? ' · hasta ' + esc(fmtFecha(m.fin)) : ''}</div></div>
      ${m.activo === false ? '<span class="eti gris">Terminado</span>' : etiquetaExistencia(m)}
    </div></article>`;
}

function tarjetaDoc(d) {
  return `<article class="tarjeta click" data-acc="verDoc" data-id="${esc(d.id)}"><div class="fila">
    <span style="color:var(--pri)">${I('doc')}</span>
    <div class="crece"><div class="t-titulo">${esc(d.titulo || d.tipo)}</div><div class="t-chico">${esc(nombreDe(d.perfilId))} · ${esc(fmtFecha(d.fecha))}</div></div>
    <span class="eti">${esc(d.tipo)}</span></div></article>`;
}

const tomasDeHoy = (filtro) => {
  const hoy = inicioDia(Date.now());
  return S.medicamentos.filter((m) => m.activo !== false && (!filtro || m.perfilId === filtro) &&
      (!m.inicio || inicioDia(m.inicio) <= hoy) && (!m.fin || inicioDia(m.fin) >= hoy) && tocaEnDia(m, hoy))
    .flatMap((m) => (m.horarios || []).map((h) => ({ m, h })))
    .sort((a, b) => minutosDe(a.h) - minutosDe(b.h));
};

// ======================================================================= Vistas

VISTAS.inicio = () => {
  const ahora = Date.now(), dia = claveDia(ahora);
  const prox = S.citas.filter((c) => c.estado === 'Programada' && c.fecha >= ahora - 2 * 36e5 && (!S.filtro || c.perfilId === S.filtro)).sort((a, b) => a.fecha - b.fecha);
  const en24 = prox.filter((c) => c.fecha - ahora < 864e5);
  const hechas = new Set(S.tomas.filter((t) => t.dia === dia).map((t) => t.id));
  const tomas = tomasDeHoy(S.filtro);
  const nombre = (S.usuario?.nombre || '').split(' ')[0];
  return {
    titulo: S.familia?.nombre || 'Salud Familiar', sub: S.esAdmin ? 'Administrador · ves a toda la familia' : 'Ves solo tu información',
    fab: ['Cita', 'cita', ''],
    html: `<div><p class="t-grande">Hola${nombre ? ', ' + esc(nombre) : ''}</p><div class="t-chico">${esc(fmtFecha(ahora))}</div></div>
      ${S.esAdmin && S.dispositivos.some((d) => d.estado !== 'aprobado') ? (() => { const n = S.dispositivos.filter((d) => d.estado !== 'aprobado').length;
        return `<div class="aviso click" data-ir="familia">${I('candado')}<div class="crece"><b>${n === 1 ? '1 celular espera tu aprobación' : `${n} celulares esperan tu aprobación`}</b></div><span>Ver ›</span></div>`; })() : ''}
      ${(() => { const ahora2 = Date.now(); const l = S.citas.filter((c) => c.estado === 'Programada' && c.fecha < ahora2 - 2 * 3600e3 && c.fecha > ahora2 - 14 * 864e5 && (!S.filtro || c.perfilId === S.filtro)).sort((a, b) => b.fecha - a.fecha);
        return l.length ? `<div class="tarjeta" style="background:var(--verde-claro);border-color:transparent"><b style="color:var(--verde)">✅ ¿Cómo les fue? Completa estas consultas</b>
          <div class="t-chico">Anota diagnóstico, indicaciones y recetas surtidas; pasan al historial.</div>
          ${l.map((c) => `<div class="fila" style="margin-top:.45rem"><div class="crece"><b>${esc(c.motivo || 'Cita médica')}</b><div class="t-chico">${esc(nombreDe(c.perfilId))} · ${esc(fmtFechaHora(c.fecha))}</div></div>
            <button class="btn chico" data-acc="completar" data-id="${esc(c.id)}">Completar</button></div>`).join('')}</div>` : ''; })()}
      ${tarjetaFaltantes(S.filtro)}${tarjetaSinConsulta(S.filtro)}
      ${en24.length ? `<div class="aviso">${I('reloj')}<div><b>${en24.length === 1 ? 'Cita en menos de 24 horas' : `${en24.length} citas en menos de 24 horas`}</b><br>${esc(nombreDe(en24[0].perfilId))} · ${esc(fmtFechaHora(en24[0].fecha))}</div></div>` : ''}
      ${chipsPerfiles(S.filtro)}
      <div class="t-seccion"><span class="crece">Próximas citas</span><button class="btn chico" data-ir="citas">Ver todas</button></div>
      ${prox.length ? prox.slice(0, 4).map((c) => tarjetaCita(c, false).replace('<article class="tarjeta franja"', `<article class="tarjeta franja click" data-acc="cita" data-id="${esc(c.id)}"`)).join('') : '<div class="vacio">No hay citas programadas. Toca «Cita» para agregar.</div>'}
      <div class="t-seccion">Medicamentos de hoy</div>
      ${tomas.length ? tomas.map(({ m, h }) => { const id = idToma(m.id, dia, h); const ok = hechas.has(id); return `<div class="tarjeta"><label class="fila" style="cursor:pointer">
        <span class="hora">${esc(hora12(h))}</span><div class="crece"><div class="t-titulo ${ok ? 'tachado' : ''}">${esc(m.nombre)}${m.dosis ? ' · ' + esc(m.dosis) : ''}</div><div class="t-chico">${esc(nombreDe(m.perfilId))}</div>${m.pendienteSurtir > 0 ? `<div class="t-chico" style="color:var(--ambar,#b7791f);font-weight:600">⏳ Pendiente de surtir${enPausa(m) ? ' · sin recordatorio' : ''}</div>` : ''}</div>
        <input type="checkbox" style="width:1.5rem;height:1.5rem;accent-color:var(--pri)" data-cambio="toma" data-id="${esc(m.id)}" data-h="${esc(h)}" ${ok ? 'checked' : ''} aria-label="Ya se tomó"></label></div>`; }).join('') : '<div class="vacio">No hay tomas programadas para hoy.</div>'}`
  };
};

VISTAS.citas = () => {
  const ahora = Date.now(), q = S.buscar.toLowerCase();
  const prox = S.pestanaCitas === 0;
  const lista = S.citas.filter((c) => (!S.filtro || c.perfilId === S.filtro) &&
      (prox ? c.estado === 'Programada' && c.fecha >= ahora - 2 * 36e5 : c.estado !== 'Programada' || c.fecha < ahora - 2 * 36e5) &&
      (!q || [c.motivo, c.lugar, c.notas, nombreDe(c.perfilId), medico(c.medicoId)?.nombre].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => prox ? a.fecha - b.fecha : b.fecha - a.fecha);
  return {
    titulo: 'Citas', fab: ['Cita', 'cita', ''],
    html: `<div class="tabs"><button class="${prox ? 'on' : ''}" data-acc="pestana" data-id="0">Próximas</button><button class="${prox ? '' : 'on'}" data-acc="pestana" data-id="1">Historial</button></div>
      ${chipsPerfiles(S.filtro)}
      <input class="buscar" id="buscarCitas" type="search" placeholder="Buscar por motivo, médico o lugar" value="${esc(S.buscar)}" data-input="buscar">
      ${lista.length ? lista.map((c) => tarjetaCita(c)).join('') : `<div class="vacio">${prox ? 'Sin citas próximas.' : 'Sin citas anteriores. Al completar una cita aparecerá aquí con su diagnóstico.'}</div>`}`
  };
};

VISTAS.meds = () => {
  const lista = S.medicamentos.filter((m) => (!S.filtro || m.perfilId === S.filtro) && (S.verInactivos || m.activo !== false))
    .sort((a, b) => nombreDe(a.perfilId).localeCompare(nombreDe(b.perfilId), LOC) || porNombre(a, b));
  return {
    titulo: 'Medicamentos', fab: ['Medicamento', 'med', ''],
    html: `${chipsPerfiles(S.filtro)}
      ${tarjetaFaltantes(S.filtro)}${tarjetaSinConsulta(S.filtro)}
      ${tarjetaCumplimiento('Tomas cumplidas (7 días)' + (S.filtro ? ' · ' + nombreDe(S.filtro).split(' ')[0] : ''), cumplimiento(S.filtro))}
      <label class="check"><input type="checkbox" data-cambio="verInactivos" ${S.verInactivos ? 'checked' : ''}>Mostrar tratamientos terminados</label>
      ${lista.length ? lista.map(tarjetaMed).join('') : '<div class="vacio">Sin medicamentos. Toca «Medicamento» para agregar.</div>'}`
  };
};

/** Cuentas del grupo con su rol y a qué familiar están ligadas (solo administrador). */
function infoCuenta(f, uid) {
  const i = f.miembrosInfo?.[uid] || {};
  const perfilesDe = S.perfiles.filter((p) => (p.cuentas || []).includes(uid));
  const correo = i.email || perfilesDe.map((p) => p.cuentasInfo?.[uid]).find(Boolean) || '';
  return { nombre: i.nombre || '', correo, perfilesDe };
}
function tarjetasCuentas(f) {
  const admins = f.admins || [f.creador];
  const yo = S.usuario?.uid, soyCreador = f.creador === yo;
  return (f.miembros || []).map((uid) => {
    const { nombre, correo, perfilesDe } = infoCuenta(f, uid);
    const rol = uid === f.creador ? 'Creador · administrador' : admins.includes(uid) ? 'Administrador' : 'Familiar';
    const titulo = nombre || correo || 'Cuenta sin nombre (aún no abre la app)';
    const ligada = perfilesDe.length ? 'Ve a: ' + perfilesDe.map((p) => p.nombre).join(', ') : (admins.includes(uid) ? 'Ve a toda la familia' : 'No está ligada a ningún familiar: no ve nada');
    const botones = [
      `<button class="btn chico" data-acc="ligarCuenta" data-uid="${esc(uid)}">${admins.includes(uid) ? 'Ligar a su ficha' : 'Ligar a un familiar'}</button>`,
      uid !== yo && admins.includes(uid) && soyCreador ? `<button class="btn chico peligro" data-acc="quitarAdmin" data-uid="${esc(uid)}">Quitar administrador</button>` : '',
      uid === yo || uid === f.creador ? '' : `<button class="btn chico peligro" data-acc="sacarCuenta" data-uid="${esc(uid)}">Sacar del grupo</button>`
    ].join('');
    return `<article class="tarjeta"><div class="t-titulo">${esc(titulo)}${uid === yo ? ' (tú)' : ''}</div>
      ${nombre && correo ? `<div class="t-chico">${esc(correo)}</div>` : ''}
      <div class="fila envolver" style="margin-top:.3rem"><span class="eti ${admins.includes(uid) ? 'rojo' : 'verde'}">${rol}</span><span class="t-chico">${esc(ligada)}</span></div>
      ${botones ? `<div class="fila envolver" style="margin-top:.5rem">${botones}</div>` : ''}</article>`;
  }).join('');
}

VISTAS.familia = () => {
  const f = S.familia;
  return {
    titulo: 'Familia', sub: S.esAdmin ? 'Administrador' : '', fab: S.esAdmin ? ['Familiar', 'perfilEditar', ''] : null,
    html: `${f && S.esAdmin ? `<div class="tarjeta"><div class="t-titulo">${esc(f.nombre)}</div>
      <div class="caja" style="margin-top:.6rem">Para invitar a un familiar, entra a su ficha y toca <b>Invitar</b>: recibirá un código personal y solo verá lo suyo.</div></div>
      <div class="t-seccion">Cuentas conectadas</div>${tarjetasCuentas(f)}
      <div class="t-seccion">Celulares conectados</div>${tarjetasCelulares(f)}`
    : f ? `<div class="caja">Grupo «${esc(f.nombre)}». Aquí ves solo tu información; el administrador ve la de toda la familia.</div>` : ''}
      <div class="t-seccion">${S.esAdmin ? 'Integrantes' : 'Mi perfil'}</div>
      ${S.perfiles.length ? [...S.perfiles].sort(porNombre).map((p) => `<article class="tarjeta click" data-ir="perfil/${esc(p.id)}"><div class="fila">
        <span class="av" style="--color:${esc(p.color || '#0B5FA5')}">${esc(iniciales(p.nombre))}</span>
        <div class="crece"><div class="t-titulo">${esc(p.nombre)}</div><div class="t-chico">${esc([p.parentesco, edad(p.fechaNac), p.tipoSangre ? 'Sangre ' + p.tipoSangre : ''].filter(Boolean).join(' · '))}</div></div>
        ${p.alergias ? '<span class="eti rojo">Alergias</span>' : ''}
        ${S.esAdmin ? `<span class="eti ${(p.cuentas || []).length ? 'verde' : 'gris'}">${(p.cuentas || []).length ? (p.cuentas.length === 1 ? '1 cuenta' : p.cuentas.length + ' cuentas') : 'Sin cuenta'}</span>` : ''}</div></article>`).join('')
        : `<div class="vacio">${S.esAdmin ? 'Agrega a cada familiar, aunque no tenga celular.' : 'Aún no tienes un perfil asignado. Pide al administrador tu código personal.'}</div>`}`
  };
};

VISTAS.perfil = () => {
  const p = perfil(S.param);
  if (!p) return { titulo: 'Familiar', atras: true, html: '<div class="vacio">Cargando…</div>' };
  const ahora = Date.now();
  const citas = S.citas.filter((c) => c.perfilId === p.id && c.estado === 'Programada' && c.fecha >= ahora - 2 * 36e5).sort((a, b) => a.fecha - b.fecha);
  const pasadas = S.citas.filter((c) => c.perfilId === p.id && (c.estado !== 'Programada' || c.fecha < ahora - 2 * 36e5)).sort((a, b) => b.fecha - a.fecha);
  const meds = S.medicamentos.filter((m) => m.perfilId === p.id && m.activo !== false);
  const docs = S.documentos.filter((d) => d.perfilId === p.id).sort((a, b) => b.fecha - a.fecha);
  const medic = S.mediciones.filter((m) => m.perfilId === p.id).sort((a, b) => b.fecha - a.fecha);
  const vacs = S.vacunas.filter((v) => v.perfilId === p.id).sort((a, b) => b.fecha - a.fecha);
  const gastoAnio = S.gastos.filter((g) => g.perfilId === p.id && anioDe(g.fecha) === anioDe(ahora)).reduce((s, g) => s + (g.monto || 0), 0);
  const dato = (t, v, rojo) => v ? `<div><b>${t}:</b> <span style="${rojo ? 'color:var(--rojo)' : ''}">${esc(v)}</span></div>` : '';
  return {
    titulo: p.nombre, sub: p.parentesco, atras: true,
    html: `<div class="tarjeta"><div class="fila"><span class="av" style="--color:${esc(p.color || '#0B5FA5')};width:3.2rem;height:3.2rem">${esc(iniciales(p.nombre))}</span>
        <div class="crece"><div class="t-titulo" style="font-size:1.15rem">${esc(p.nombre)}</div><div class="t-chico">${esc([p.parentesco, edad(p.fechaNac)].filter(Boolean).join(' · '))}</div></div>
        ${p.telefono ? `<a class="btn chico" href="${esc(urlTel(p.telefono))}">${I('tel')}</a>` : ''}
        <button class="btn chico" data-acc="perfilEditar" data-id="${esc(p.id)}">${I('editar')}Editar</button></div>
      <div style="margin-top:.6rem;display:flex;flex-direction:column;gap:.2rem">
        ${dato('Tipo de sangre', p.tipoSangre)}${dato('Alergias', p.alergias, true)}${dato('Padecimientos', p.padecimientos)}${dato('Seguro médico', p.seguro)}${dato('Nacimiento', fmtFecha(p.fechaNac))}${dato('Notas', p.notas)}
        ${!p.tipoSangre && !p.alergias && !p.padecimientos ? '<div class="t-chico">Sin datos de salud. Toca «Editar» para agregarlos.</div>' : ''}
        ${dato('Contacto de emergencia', p.contactoEmergencia)}
      </div>
      <div class="fila envolver" style="margin-top:.6rem"><button class="btn chico" data-acc="resumenPdf" data-id="${esc(p.id)}">${I('doc')}Resumen PDF</button>
        <button class="btn chico" data-acc="emergencia" data-id="${esc(p.id)}" style="color:var(--rojo)">${I('hospital')}Ficha de emergencia</button></div></div>
      ${tarjetaCumplimiento('Tomas cumplidas (7 días)', cumplimiento(p.id))}
      <div class="t-seccion"><span class="crece">Próximas citas</span><button class="btn chico" data-acc="cita" data-id="" data-perfil="${esc(p.id)}">${I('add')}Cita</button></div>
      ${citas.length ? citas.map((c) => tarjetaCita(c)).join('') : '<div class="vacio">Sin citas próximas.</div>'}
      <div class="t-seccion"><span class="crece">Medicamentos activos</span><button class="btn chico" data-acc="med" data-id="" data-perfil="${esc(p.id)}">${I('add')}Medicamento</button></div>
      ${meds.length ? meds.map(tarjetaMed).join('') : '<div class="vacio">Sin medicamentos activos.</div>'}
      <div class="t-seccion"><span class="crece">Mediciones</span><button class="btn chico" data-acc="medicion" data-perfil="${esc(p.id)}">${I('add')}Medición</button></div>
      ${graficasMediciones(medic)}
      ${medic.length ? `<div class="tarjeta">${medic.slice(0, 15).map((x) => `<div class="fila" style="padding:.3rem 0;border-bottom:1px solid var(--borde)"><div class="crece"><b>${esc(x.tipo)}:</b> ${esc(x.valor)}<div class="t-chico">${esc(fmtFechaHora(x.fecha))}</div></div><button class="btn chico" data-acc="borrarMedicion" data-id="${esc(x.id)}" aria-label="Borrar">${I('borrar')}</button></div>`).join('')}</div>` : '<div class="vacio">Peso, presión, glucosa… aparecerán aquí.</div>'}
      <div class="t-seccion"><span class="crece">Vacunas</span><button class="btn chico" data-acc="vacuna" data-id="" data-perfil="${esc(p.id)}">${I('add')}Vacuna</button></div>
      ${vacs.length ? vacs.map(tarjetaVacuna).join('') : '<div class="vacio">Sin vacunas registradas.</div>'}
      <div class="t-seccion"><span class="crece">Gastos médicos ${anioDe(ahora)}</span><button class="btn chico" data-acc="gasto" data-id="" data-perfil="${esc(p.id)}">${I('add')}Gasto</button></div>
      <article class="tarjeta click fila" data-ir="gastos"><b class="crece" style="font-size:1.15rem;color:var(--pri)">${pesos(gastoAnio)}</b><span class="t-chico">Ver todos ›</span></article>
      <div class="t-seccion"><span class="crece">Recetas y estudios</span><button class="btn chico" data-acc="nuevoDoc" data-perfil="${esc(p.id)}">${I('add')}Documento</button></div>
      ${docs.length ? docs.map(tarjetaDoc).join('') : '<div class="vacio">Sin documentos.</div>'}
      ${pasadas.length ? `<div class="t-seccion">Historial de consultas</div>${pasadas.slice(0, 10).map((c) => tarjetaCita(c)).join('')}` : ''}
      ${S.esAdmin ? `<div class="t-seccion">Acceso desde otros celulares</div>
      <div class="tarjeta" style="display:flex;flex-direction:column;gap:.5rem">
        <div class="t-chico">Las cuentas ligadas a ${esc(p.nombre)} reciben solo sus avisos y ven solo su información.</div>
        ${Object.entries(p.cuentasInfo || {}).filter(([u]) => (p.cuentas || []).includes(u)).map(([u, mail]) => `<div class="fila"><span class="crece">${esc(mail || 'Cuenta')}${u === S.usuario?.uid ? ' (tú)' : ''}</span>
          ${u === S.usuario?.uid ? '' : `<button class="btn chico peligro" data-acc="quitarCuenta" data-id="${esc(p.id)}" data-uid="${esc(u)}">Quitar</button>`}</div>`).join('') || '<div class="t-chico">Ninguna cuenta ligada todavía.</div>'}
        ${p.codigo ? `<div>Código personal: <b style="letter-spacing:.12em">${esc(p.codigo)}</b></div>` : ''}
        <div class="fila envolver"><button class="btn chico pri" data-acc="invitarPerfil" data-id="${esc(p.id)}">${I('compartir')}Invitar a ${esc((p.nombre || '').split(' ')[0])}</button>
        ${p.codigo ? `<button class="btn chico" data-acc="nuevoCodigo" data-id="${esc(p.id)}">Cambiar código</button>` : ''}</div>
        <div class="t-chico">Si alguien cuida a ${esc((p.nombre || '').split(' ')[0])} (p. ej. mamá de un niño), mándale también este código: verá a ambos.</div>
        <div class="t-chico">Cuando alguien se liga, lo que ya estaba registrado le aparece en cuanto abras la app como administrador.</div>
      </div>` : ''}`
  };
};

VISTAS.mas = () => ({
  titulo: 'Más',
  html: [['medicos', 'hospital', 'Médicos', 'Directorio de médicos y clínicas'], ['docs', 'doc', 'Recetas y estudios', 'Fotos y PDF de cada familiar'],
    ['vacunas', 'ok', 'Vacunas', 'Cartilla de vacunación y refuerzos'], ['gastos', 'copiar', 'Gastos médicos', 'Consultas, medicamentos y estudios por familiar'],
    ...(S.esAdmin ? [['ubicaciones', 'ubicacion', 'Ubicación de la familia', 'Dónde está quien comparte su ubicación']] : []),
    ['ajustes', 'ajustes', 'Ajustes', 'Avisos, apariencia, respaldo en Excel, grupo familiar, sesión'], ['acerca', 'info', 'Acerca de', 'Bonmen Systems']]
    .map(([r, i, t, s]) => `<article class="tarjeta click" data-ir="${r}"><div class="fila"><span style="color:var(--pri)">${I(i)}</span><div class="crece"><div class="t-titulo">${t}</div><div class="t-chico">${s}</div></div></div></article>`).join('')
});

VISTAS.medicos = () => {
  const q = S.buscarMedico.toLowerCase();
  const lista = S.medicos.filter((m) => !q || [m.nombre, m.especialidad, m.direccion].join(' ').toLowerCase().includes(q)).sort(porNombre);
  return {
    titulo: 'Médicos', atras: true, fab: ['Médico', 'medico', ''],
    html: `<input class="buscar" id="buscarMed" type="search" placeholder="Buscar por nombre o especialidad" value="${esc(S.buscarMedico)}" data-input="buscarMedico">
      ${lista.length ? lista.map((m) => `<article class="tarjeta"><div class="fila arriba"><div class="crece click" data-acc="medico" data-id="${esc(m.id)}" style="cursor:pointer">
        <div class="t-titulo">${esc(m.nombre)}</div>${m.especialidad ? `<div style="color:var(--sec);font-weight:600">${esc(m.especialidad)}</div>` : ''}
        ${m.direccion ? `<div class="t-chico">${esc(m.direccion)}</div>` : ''}</div></div>
        <div class="acciones">${m.telefono ? `<a class="btn chico" href="${esc(urlTel(m.telefono))}">${I('tel')}Llamar</a><a class="btn chico" href="${esc(urlWa(m.telefono))}" target="_blank" rel="noopener">${I('chat')}WhatsApp</a>` : ''}
        ${m.agendaTelefono ? `<a class="btn chico" href="${esc(urlTel(m.agendaTelefono))}">${I('evento')}Citas${m.agendaNombre ? ' (' + esc(m.agendaNombre) + ')' : ''}</a>` : ''}
        ${m.agendaTelefono && m.agendaWhatsapp !== false ? `<a class="btn chico" href="${esc(urlWa(m.agendaTelefono, textoAgendar(m)))}" target="_blank" rel="noopener">${I('chat')}Pedir cita</a>` : ''}
        ${m.direccion ? `<a class="btn chico" href="${esc(urlMapa(m.direccion))}" target="_blank" rel="noopener">${I('lugar')}Mapa</a>` : ''}
        <button class="btn chico" data-acc="medico" data-id="${esc(m.id)}">${I('editar')}Editar</button></div></article>`).join('') : '<div class="vacio">Sin médicos registrados.</div>'}`
  };
};

VISTAS.docs = () => {
  const lista = S.documentos.filter((d) => (!S.filtro || d.perfilId === S.filtro) && (!S.filtroTipoDoc || d.tipo === S.filtroTipoDoc)).sort((a, b) => b.fecha - a.fecha);
  return {
    titulo: 'Recetas y estudios', atras: true, fab: ['Documento', 'nuevoDoc', ''],
    html: `${chipsPerfiles(S.filtro)}
      <div class="chips">${['', ...TIPOS_DOC].map((t) => `<button class="chip ${S.filtroTipoDoc === t ? 'on' : ''}" data-acc="filtroTipoDoc" data-id="${esc(t)}">${t || 'Todos los tipos'}</button>`).join('')}</div>
      ${lista.length ? lista.map(tarjetaDoc).join('') : '<div class="vacio">Sin documentos. Toca «Documento» para tomar una foto o subir un PDF.</div>'}`
  };
};

VISTAS.ajustes = () => {
  const filtro = LS.get('perfilesAvisos', []);
  const perm = !('Notification' in window) ? 'no' : Notification.permission;
  const f = S.familia;
  return {
    titulo: 'Ajustes', atras: true,
    html: `<div class="t-seccion">Avisos</div>
      <div class="tarjeta" style="display:flex;flex-direction:column;gap:.6rem">
        <div>Notificaciones del navegador: <b>${perm === 'granted' ? 'activadas' : perm === 'denied' ? 'bloqueadas' : perm === 'no' ? 'no disponibles' : 'sin activar'}</b></div>
        <div class="t-chico">Avisan mientras la app está abierta. Para que suene aunque esté cerrada, usa el botón <b>Alarma</b> de cada cita o medicamento: lo agrega a tu Google Calendar con su recordatorio.</div>
        <div class="fila envolver"><button class="btn chico pri" data-acc="permisoNotif">${I('campana')}Activar notificaciones</button><button class="btn chico" data-acc="probarNotif">Probar aviso</button></div>
        ${perm === 'denied' ? '<div class="error">Están bloqueadas: actívalas en el candado junto a la dirección › Notificaciones.</div>' : ''}
      </div>
      <div class="tarjeta"><div style="font-weight:600;margin-bottom:.3rem">¿De quién quieres recibir avisos en este equipo?</div>
        <div class="t-chico" style="margin-bottom:.3rem">Sin marcar ninguno = de todos.</div>
        ${[...S.perfiles].sort(porNombre).map((p) => `<label class="check"><input type="checkbox" data-cambio="perfilAviso" data-id="${esc(p.id)}" ${filtro.includes(p.id) ? 'checked' : ''}>${esc(p.nombre)}${p.parentesco ? ` (${esc(p.parentesco)})` : ''}</label>`).join('')}
      </div>
      ${calendarioAuto() ? `<div class="t-seccion">Google Calendar</div>
      <div class="tarjeta" style="display:flex;flex-direction:column;gap:.6rem">
        <div class="t-chico">Las citas y medicamentos se copian solos a Google Calendar: un calendario por familiar. ${S.esAdmin ? 'Tú ves todos; cada familiar, solo el suyo.' : 'Tú ves el tuyo.'} Si algo cambia en la app, el calendario se actualiza solo.</div>
        ${[...S.perfiles].sort(porNombre).map((p) => p.calendarioId
          ? `<a class="btn chico" href="${esc(urlCalendario(p.calendarioId))}" target="_blank" rel="noopener">${I('evento')}Agregar «Salud – ${esc(p.nombre)}»</a>`
          : `<div class="t-chico">${esc(p.nombre)}: preparando su calendario…</div>`).join('')}
        <div class="t-chico">Ábrelo con la cuenta de Google con que te lo compartieron. Después, en Google Calendar › Configuración › ese calendario › <b>Notificaciones de eventos</b>, pon <b>0 minutos antes</b> para que suene a la hora.</div>
      </div>` : ''}
      <div class="t-seccion">Medicamentos de otros familiares</div>
      <div class="tarjeta" style="display:flex;flex-direction:column;gap:.5rem">
        <div class="t-chico">Tus medicamentos suenan a su hora. Los de los demás te avisan solo si no los marcan como tomados a tiempo.</div>
        <div class="chips">${[[0, 'A la misma hora'], [10, '10 min después'], [15, '15 min después'], [30, '30 min después']].map(([v, t]) => `<button class="chip ${LS.get('retrasoOtros', 15) === v ? 'on' : ''}" data-acc="retrasoOtros" data-id="${v}">${t}</button>`).join('')}</div>
        <div class="t-chico">Para que tus propios medicamentos suenen a tiempo, tu ficha debe estar ligada a tu cuenta (Familia › Cuentas conectadas › Ligar a su ficha).</div>
      </div>
      ${S.autorizados ? panelAutorizados() : ''}
      <div class="t-seccion">Apariencia</div>
      <div class="tarjeta" style="display:flex;flex-direction:column;gap:.5rem">
        <div style="font-weight:600">Tema</div>
        <div class="chips">${[['auto', 'Automático'], ['horario', 'Por horario'], ['claro', 'Claro'], ['oscuro', 'Oscuro']].map(([v, t]) => `<button class="chip ${LS.get('tema', 'auto') === v ? 'on' : ''}" data-acc="tema" data-id="${v}">${t}</button>`).join('')}</div>
        ${LS.get('tema', 'auto') === 'auto' ? '<div class="t-chico">Automático sigue el modo oscuro de tu equipo (no la hora).</div>' : ''}
        ${LS.get('tema', 'auto') === 'horario' ? `<div class="t-chico">Oscuro de ${esc(LS.get('temaDesde', '19:00'))} a ${esc(LS.get('temaHasta', '07:00'))}; claro el resto del día.</div>
        <div class="fila" style="gap:.6rem;flex-wrap:wrap">
          <label class="campo" style="margin:0">Oscuro desde<input type="time" data-cambio="temaHora" data-id="temaDesde" value="${esc(LS.get('temaDesde', '19:00'))}"></label>
          <label class="campo" style="margin:0">Claro desde<input type="time" data-cambio="temaHora" data-id="temaHasta" value="${esc(LS.get('temaHasta', '07:00'))}"></label>
        </div>` : ''}
        <div style="font-weight:600">Tamaño de letra</div>
        <div class="chips">${[[1, 'Normal'], [1.15, 'Grande'], [1.3, 'Muy grande']].map(([v, t]) => `<button class="chip ${LS.get('letra', 1) === v ? 'on' : ''}" data-acc="letra" data-id="${v}">${t}</button>`).join('')}</div>
      </div>
      <div class="t-seccion">Respaldo</div>
      <div class="tarjeta" style="display:flex;flex-direction:column;gap:.5rem">
        <div class="t-chico">Descarga toda la información (familiares, citas, medicamentos, tomas, mediciones, vacunas, gastos y médicos) en un archivo de Excel.</div>
        <button class="btn chico" data-acc="exportarExcel">${I('bajar')}Exportar todo a Excel</button>
        ${S.esAdmin ? `<div class="t-chico">Respaldo automático: cada noche en el servidor (30 días) y cada domingo por correo al administrador.</div>
        <label class="btn chico" style="cursor:pointer">${I('abrir')}Restaurar desde respaldo<input type="file" accept=".json,.gz,application/json,application/gzip" class="oculto" data-cambio="restaurar"></label>` : ''}
      </div>
      <div class="t-seccion">Instalar en el celular</div>
      <div class="tarjeta t-chico" style="font-size:.9rem">
        <b>Android (Chrome):</b> menú ⋮ › <i>Instalar aplicación</i> o <i>Agregar a pantalla principal</i>.<br>
        <b>iPhone (Safari):</b> botón Compartir › <i>Agregar a inicio</i>.
        ${installPrompt ? `<div style="margin-top:.6rem"><button class="btn chico pri" data-acc="instalar">Instalar ahora</button></div>` : ''}
      </div>
      <div class="t-seccion">Grupo familiar</div>
      <div class="tarjeta" style="display:flex;flex-direction:column;gap:.6rem">
        ${f ? `<div>${esc(f.nombre)} · ${S.esAdmin ? 'eres <b>administrador</b>: recibes avisos de toda la familia (puedes limpiar la selección de arriba)' : 'eres <b>familiar</b>: ves y recibes avisos solo de tu información'}</div>` : ''}
        ${f && S.esAdmin ? `<div class="t-chico">Para invitar a alguien, entra a su ficha en Familia y toca «Invitar».</div>` : ''}
        <button class="btn chico peligro" data-acc="salirFamilia">Salir de este grupo familiar</button>
      </div>
      <div class="t-seccion">Sesión</div>
      <div class="tarjeta fila envolver"><span class="crece">${esc(S.usuario?.email || '')}</span><button class="btn chico" data-acc="cerrarSesion">Cerrar sesión</button></div>`
  };
};

// Ubicación de la familia (solo administradores). Se comparte desde la app Android de cada quien
// (Ajustes › Compartir mi ubicación); la web solo la muestra.
VISTAS.ubicaciones = () => {
  const ahora = Date.now();
  const hace = (f) => { const m = Math.max(0, Math.floor((ahora - f) / 6e4)); return m < 1 ? 'hace un momento' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.floor(m / 60)} h ${m % 60} min` : fmtFechaHora(f); };
  const l = [...S.ubicaciones].sort((a, b) => String(a.nombre).localeCompare(String(b.nombre)));
  return {
    titulo: 'Ubicación de la familia', atras: true,
    html: `<div class="t-chico">Aparece quien activó «Compartir mi ubicación» en Ajustes de la app de su celular. Se actualiza cada 15 minutos.</div>
      ${!S.esAdmin ? '<div class="vacio">Solo los administradores ven las ubicaciones.</div>' : !l.length ? '<div class="vacio">Nadie está compartiendo su ubicación todavía.</div>' : l.map((u) => `<article class="tarjeta">
        <div class="fila"><span style="color:var(--pri)">${I('ubicacion')}</span><b class="crece">${esc(u.nombre || 'Sin nombre')}</b>${u.bateria >= 0 ? `<span class="t-chico">🔋 ${u.bateria}%</span>` : ''}</div>
        <div class="t-chico">${esc(hace(u.fecha))} · precisión ±${Math.round(u.precision || 0)} m</div>
        ${ahora - u.fecha > 36e5 ? '<div class="t-chico" style="color:var(--rojo)">Lleva más de una hora sin actualizarse: puede estar apagado, sin internet o con ahorro de batería.</div>' : ''}
        <div class="fila envolver" style="margin-top:.4rem"><a class="btn crece" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${u.lat},${u.lng}">Ver en el mapa</a>
          <a class="btn crece" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${u.lat},${u.lng}">Cómo llegar</a></div></article>`).join('')}`
  };
};

VISTAS.acerca = () => ({
  titulo: 'Acerca de', atras: true,
  html: `<div class="tarjeta" style="text-align:center;display:flex;flex-direction:column;gap:.5rem">${LOGO}
    <div class="t-titulo" style="font-size:1.25rem">Salud Familiar</div><div class="t-chico">Versión web ${VERSION}</div>
    <div style="font-weight:600">Desarrollado por Bonmen Systems</div>
    <div class="t-chico">${esc(AVISO_LEGAL)}</div>
    <div class="t-chico">Contacto: julio@bonmensystems.com · 81 1682 5530</div>
    <div class="t-chico">Esta app organiza información; no sustituye la indicación de tu médico.</div></div>`
});

// ======================================================================= Formularios

function formCita(id, perfilInicial, plantilla) {
  const o = id ? S.citas.find((c) => c.id === id) : null;
  const c = o ? JSON.parse(JSON.stringify(o)) : {
    perfilId: perfilInicial || plantilla?.perfilId || S.filtro || S.perfiles.find((p) => p.parentesco === 'Yo')?.id || S.perfiles[0]?.id || '',
    medicoId: plantilla?.medicoId || '', motivo: plantilla?.motivo || '', lugar: plantilla?.lugar || '',
    fecha: plantilla ? sumarDias(inicioDia(Date.now()), 30) + 10 * 36e5 : sumarDias(inicioDia(Date.now()), 1) + 10 * 36e5,
    estado: 'Programada', notas: plantilla ? 'Consulta de seguimiento.' : '', avisos: [1440, 60],
    checklist: CHECKLIST_BASE.map((t) => ({ texto: t, hecho: false })), diagnostico: '', indicaciones: ''
  };
  let lista = c.checklist || [];
  abrirHoja(o ? 'Editar cita' : plantilla ? 'Cita de seguimiento' : 'Nueva cita', `
    <form id="fc" style="display:flex;flex-direction:column;gap:.85rem" novalidate>
      <label class="campo">Familiar *<select id="cPer">${opcionesPerfiles(c.perfilId)}</select></label>
      <label class="campo">Motivo o especialidad *<input id="cMot" value="${esc(c.motivo)}" placeholder="Medicina general" list="slMot" autocapitalize="sentences"></label>
      ${listaSugerencias('slMot', [...S.citas.map((x) => x.motivo), ...ESPECIALIDADES_TODAS])}
      <div class="chips">${ESPECIALIDADES.map((e) => `<button type="button" class="chip" data-esp="${esc(e)}">${esc(e)}</button>`).join('')}</div>
      <div class="rejilla"><label class="campo">Fecha *<input id="cFec" type="date" value="${aInputFecha(c.fecha)}"></label>
        <label class="campo">Hora *<input id="cHor" type="time" value="${aInputHora(c.fecha)}"></label></div>
      <div class="fila"><label class="campo crece">Médico<select id="cMed">${opcionesMedicos(c.medicoId)}</select></label>
        <button type="button" class="btn" id="cNuevoMed" style="align-self:flex-end" aria-label="Agregar médico">${I('add')}</button></div>
      <label class="campo">Lugar o dirección<input id="cLug" value="${esc(c.lugar)}" placeholder="Clínica, consultorio o dirección" list="slLug" autocapitalize="sentences"></label>
      ${listaSugerencias('slLug', [...S.citas.map((x) => x.lugar), ...S.medicos.map((x) => x.direccion)])}
      ${o ? `<label class="campo">Estado<select id="cEst">${['Programada', 'Realizada', 'Cancelada'].map((e) => `<option ${e === c.estado ? 'selected' : ''}>${e}</option>`).join('')}</select></label>` : ''}
      <div><div class="t-seccion" style="margin:0 0 .2rem">Avisarme</div>
        ${AVISOS_CITA.map(([m, t]) => `<label class="check"><input type="checkbox" class="cAv" value="${m}" ${(c.avisos || []).includes(m) ? 'checked' : ''}>${t}</label>`).join('')}</div>
      <div><div class="t-seccion" style="margin:0 0 .2rem">Preparación (qué llevar o hacer)</div><div id="cLista"></div>
        <div class="fila" style="margin-top:.3rem"><input class="buscar crece" id="cNuevo" placeholder="Ayuno de 8 horas"><button type="button" class="btn" id="cAgregar">Agregar</button></div></div>
      <label class="campo">Notas<textarea id="cNot" placeholder="Síntomas, preguntas para el médico, póliza…">${esc(c.notas)}</textarea></label>
      ${o && c.estado !== 'Programada' ? `<label class="campo">Diagnóstico<textarea id="cDiag">${esc(c.diagnostico || '')}</textarea></label>
        <label class="campo">Indicaciones / receta<textarea id="cInd">${esc(c.indicaciones || '')}</textarea></label>` : ''}
      <div class="error" id="cErr"></div>
      <div class="fila">${o ? '<button type="button" class="btn peligro crece" id="cBorrar">Borrar</button>' : ''}<button class="btn pri crece">Guardar</button></div>
    </form>`, (h) => {
    const pintarLista = () => {
      $('#cLista', h).innerHTML = lista.map((x, i) => `<div class="fila"><label class="check crece"><input type="checkbox" data-i="${i}" ${x.hecho ? 'checked' : ''}>${esc(x.texto)}</label><button type="button" class="btn chico" data-quitar="${i}" aria-label="Quitar">${I('cerrar')}</button></div>`).join('') || '<div class="t-chico">Sin pendientes.</div>';
    };
    pintarLista();
    $('#cLista', h).addEventListener('change', (e) => { const i = e.target.dataset.i; if (i !== undefined) lista[i].hecho = e.target.checked; });
    $('#cLista', h).addEventListener('click', (e) => { const b = e.target.closest('[data-quitar]'); if (b) { lista.splice(+b.dataset.quitar, 1); pintarLista(); } });
    const agregar = () => { const v = $('#cNuevo', h).value.trim(); if (v) { lista.push({ texto: v, hecho: false }); $('#cNuevo', h).value = ''; pintarLista(); } };
    $('#cAgregar', h).onclick = agregar;
    $('#cNuevo', h).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); agregar(); } });
    $$('[data-esp]', h).forEach((b) => b.onclick = () => { $('#cMot', h).value = b.dataset.esp; });
    conectarLugar($('#cLug', h), 'slLug', [...S.citas.map((x) => x.lugar), ...S.medicos.map((x) => x.direccion)]);
    $('#cMed', h).onchange = () => { const m = medico($('#cMed', h).value); if (m && !$('#cLug', h).value) $('#cLug', h).value = m.direccion || ''; };
    $('#cNuevoMed', h).onclick = () => formMedico('', (nuevo) => {
      $('#cMed', h).insertAdjacentHTML('beforeend', `<option value="${esc(nuevo.id)}">${esc(nuevo.nombre)}</option>`);
      $('#cMed', h).value = nuevo.id;
      if (!$('#cLug', h).value) $('#cLug', h).value = nuevo.direccion || '';
    });
    $('#cBorrar', h)?.addEventListener('click', async () => {
      await cerrarHoja();
      if (await confirmar('¿Borrar la cita?', 'Se borrará para toda la familia.')) { D.borrar(S.fid, 'citas', o.id); aviso('Cita borrada'); }
    });
    $('#fc', h).onsubmit = async (e) => {
      e.preventDefault();
      const fecha = deInputs($('#cFec', h).value, $('#cHor', h).value);
      const datos = {
        ...c, perfilId: $('#cPer', h).value, motivo: $('#cMot', h).value.trim(), medicoId: $('#cMed', h).value,
        lugar: $('#cLug', h).value.trim(), fecha, notas: $('#cNot', h).value.trim(), checklist: lista,
        avisos: $$('.cAv', h).filter((x) => x.checked).map((x) => +x.value),
        estado: $('#cEst', h)?.value || c.estado || 'Programada',
        diagnostico: $('#cDiag', h) ? $('#cDiag', h).value.trim() : (c.diagnostico || ''),
        indicaciones: $('#cInd', h) ? $('#cInd', h).value.trim() : (c.indicaciones || '')
      };
      if (!datos.perfilId) { $('#cErr', h).textContent = 'Elige el familiar (agrégalo primero en Familia).'; return; }
      if (!datos.motivo) { $('#cErr', h).textContent = 'Escribe el motivo o la especialidad.'; return; }
      if (!fecha) { $('#cErr', h).textContent = 'Elige la fecha.'; return; }
      // Entre 0:00 y 5:59 casi siempre es un error de a.m./p.m.: se pregunta antes de guardar
      if (new Date(fecha).getHours() < 6) {
        const tarde = fecha + 12 * 36e5;
        const cambiar = await confirmar('¿Es de madrugada?', `La cita quedó a las ${fmtHora(fecha)} (de madrugada). ¿No será a las ${fmtHora(tarde)}?`, `Cambiar a ${fmtHora(tarde)}`, 'Sí, es de madrugada');
        if (cambiar) datos.fecha = tarde;
      }
      const nuevoId = guardarReg('citas', o?.id, datos);
      await cerrarHoja();
      aviso(o ? 'Cita actualizada' : 'Cita guardada');
      if (!o) ofrecerAlarma({ ...datos, id: nuevoId });
    };
  });
}

function ofrecerAlarma(c) {
  if (calendarioAuto()) { aviso('Se agregará sola a Google Calendar'); return; }
  abrirHoja('Cita guardada', `<p>¿Quieres que suene una alarma aunque la app esté cerrada? Agrégala a tu calendario del celular.</p>
    <a class="btn pri ancho" href="${esc(gcalCita(c))}" target="_blank" rel="noopener" data-cerrar-hoja>${I('alarma')}Agregar a Google Calendar</a>
    <button class="btn ancho" id="oIcs">${I('bajar')}Descargar .ics (otros calendarios)</button>
    <button class="btn ancho" id="oWa">${I('chat')}Avisar por WhatsApp</button>
    <button class="btn ancho" data-cerrar-hoja>Ahora no</button>`, (h) => {
    $('#oIcs', h).onclick = () => icsCita(c);
    $('#oWa', h).onclick = () => waCita(c);
  });
}

function formCompletar(id) {
  const c = S.citas.find((x) => x.id === id); if (!c) return;
  abrirHoja('Completar consulta', `<div class="caja">${esc(nombreDe(c.perfilId))} · ${esc(c.motivo)}<br>${esc(fmtFechaHora(c.fecha))}</div>
    <label class="campo">Diagnóstico o resumen<textarea id="kDiag" placeholder="Revisión general satisfactoria, presión 118/76…"></textarea></label>
    <label class="campo">Indicaciones o receta<textarea id="kInd" placeholder="Paracetamol 500 mg cada 8 h por 3 días…"></textarea></label>
    ${recetasDeCita(c).length ? `<div class="t-seccion">Recetas</div><div class="t-chico">¿Qué pasó con cada medicamento? Los que falten por surtir te los recordamos hasta que los surtas.</div>
      ${recetasDeCita(c).map((m) => `<label class="campo">${esc(m.nombre)}${m.dosis ? ` · ${esc(m.dosis)}` : ''}<select data-rec="${esc(m.id)}">
        <option value="">— Sin marcar —</option>${Object.entries(ESTADOS_RECETA).map(([v, [t]]) => `<option value="${v}" ${(c.recetas || {})[m.id] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`).join('')}` : ''}
    <label class="check"><input type="checkbox" id="kSeg">Agendar cita de seguimiento al guardar</label>
    <button class="btn ok ancho" id="kOk">${I('ok')}Guardar en historial</button>`, (h) => {
    $('#kOk', h).onclick = async () => {
      const recetas = { ...(c.recetas || {}) };
      $$('[data-rec]', h).forEach((s) => { recetas[s.dataset.rec] = s.value; });
      guardarReg('citas', c.id, { ...c, estado: 'Realizada', diagnostico: $('#kDiag', h).value.trim(), indicaciones: $('#kInd', h).value.trim(), recetas });
      const seg = $('#kSeg', h).checked;
      await cerrarHoja();
      aviso('Consulta guardada en el historial');
      if (seg) formCita('', '', c);
    };
  });
}

function formMed(id, perfilInicial) {
  const o = id ? S.medicamentos.find((m) => m.id === id) : null;
  const m = o ? { ...o, horarios: [...(o.horarios || [])] } : { perfilId: perfilInicial || S.filtro || S.perfiles[0]?.id || '', nombre: '', dosis: '', horarios: [], inicio: inicioDia(Date.now()), fin: 0, indicaciones: '', activo: true };
  m.frecuencia = frecuenciaDe(m); m.dias = [...(m.dias || [])]; m.cadaDias = m.cadaDias >= 2 ? m.cadaDias : 2;
  if (!m.dosisCantidad && !m.dosisForma && !m.dosisValor && m.dosis) {
    const p = separarDosis(m.dosis);
    if (p) Object.assign(m, { dosisCantidad: p.c, dosisForma: p.f, dosisValor: p.v, dosisUnidad: p.u });
  }
  const opc = (lista, v) => `<option value="">—</option>${[...new Set([...lista, v].filter(Boolean))].map((x) => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}`;
  const dosisVieja = !m.dosisCantidad && !m.dosisForma && !m.dosisValor && m.dosis;
  abrirHoja(o ? 'Medicamento' : 'Nuevo medicamento', `<form id="fm" style="display:flex;flex-direction:column;gap:.85rem" novalidate>
    <label class="campo">Familiar *<select id="mPer">${opcionesPerfiles(m.perfilId)}</select></label>
    <label class="campo">Medicamento *<input id="mNom" value="${esc(m.nombre)}" placeholder="Paracetamol" list="slMed" autocapitalize="sentences"></label>
    ${listaSugerencias('slMed', [...S.medicamentos.map((x) => x.nombre), ...MEDICAMENTOS_COMUNES])}
    <div id="mDup" class="error" style="font-size:.85rem"></div>
    <div class="fila envolver">${m.fotoId ? `<button type="button" class="btn chico" id="mVerFoto">${I('camara')}Ver foto</button>` : ''}
      <label class="btn chico" style="cursor:pointer">${I('camara')}<span id="mFotoTxt">${m.fotoId ? 'Cambiar foto' : 'Foto de la caja'}</span><input id="mFoto" type="file" accept="image/*" class="oculto"></label></div>
    <div><div class="t-seccion" style="margin:0 0 .3rem">Dosis</div>
      ${dosisVieja ? `<div class="t-chico" style="margin-bottom:.4rem">Dosis anotada: ${esc(m.dosis)} · elígela de las listas para corregirla.</div>` : ''}
      <div class="rejilla" style="grid-template-columns:1fr 1.5fr"><label class="campo">Cantidad<select id="dCant">${opc(DOSIS_CANT, m.dosisCantidad)}</select></label>
        <label class="campo">Toma<select id="dForma">${opc(DOSIS_FORMA, m.dosisForma)}</select></label></div>
      <div class="rejilla" style="grid-template-columns:1fr 1fr;margin-top:.6rem"><label class="campo">Concentración<input id="dValor" inputmode="decimal" value="${esc(m.dosisValor || '')}" placeholder="500"></label>
        <label class="campo">Unidad<select id="dUni">${opc(DOSIS_UNIDAD, m.dosisUnidad)}</select></label></div>
      <div id="dTxt" style="margin-top:.45rem;font-weight:600;color:var(--pri)"></div></div>
    <div><div class="t-seccion" style="margin:0 0 .3rem">Horarios de toma</div><div id="mHoras"></div>
      <div class="fila" style="margin-top:.4rem"><input class="buscar crece" type="time" id="mHora" value="08:00"><button type="button" class="btn" id="mAgregar">Agregar</button></div>
      <div class="t-chico" style="margin-top:.5rem">O pon arriba la hora de la <b>primera toma</b> y elige cada cuántas horas; las demás se calculan solas.</div>
      <div class="chips" style="margin-top:.35rem">${[4, 6, 8, 12, 24].map((n) => `<button type="button" class="chip" data-cada="${n}">Cada ${n} h</button>`).join('')}</div></div>
    <div><div class="t-seccion" style="margin:0 0 .3rem">¿Qué días?</div>
      <div class="chips" id="mFrec">${[['diario', 'Todos los días'], ['dias', 'Ciertos días'], ['intervalo', 'Cada varios días']].map(([v, t]) => `<button type="button" class="chip" data-frec="${v}">${t}</button>`).join('')}</div>
      <div id="mDiasCaja" style="margin-top:.5rem"><div class="chips">${ORDEN_SEMANA.map((d) => `<button type="button" class="chip" data-dia="${d}" aria-label="${DIAS_NOMBRE[d]}" style="min-width:2.6rem;justify-content:center">${DIAS_CORTOS[d]}</button>`).join('')}</div>
        <div class="chips" style="margin-top:.4rem"><button type="button" class="chip" data-grupo="1,2,3,4,5">Lun a vie</button><button type="button" class="chip" data-grupo="1,3,5">Lun, mié, vie</button><button type="button" class="chip" data-grupo="0,6">Fin de semana</button></div></div>
      <div id="mIntCaja" class="fila" style="margin-top:.5rem">Cada <input class="buscar" id="mCada" type="number" min="2" max="60" inputmode="numeric" value="${m.cadaDias}" style="width:5rem;text-align:center"> días, contando desde la fecha de inicio</div>
      <div class="t-chico" id="mFrecTxt" style="margin-top:.35rem"></div></div>
    <div class="rejilla"><label class="campo">Inicio<input id="mIni" type="date" value="${aInputFecha(m.inicio)}"></label>
      <label class="campo">Fin (vacío = indefinido)<input id="mFin" type="date" value="${aInputFecha(m.fin)}"></label></div>
    <label class="campo">Indicaciones<textarea id="mInd" placeholder="Con alimentos, en ayunas…">${esc(m.indicaciones)}</textarea></label>
    <div><div class="t-seccion" style="margin:0 0 .3rem">Existencias</div>
      <div class="t-chico" style="margin-bottom:.4rem">Anota cuántas le quedan y te avisamos cuando se esté acabando.</div>
      <div class="rejilla" style="grid-template-columns:1fr 1fr"><label class="campo">Le quedan (<span class="xPz">piezas</span>)<input id="xQueda" inputmode="decimal" value="${existencia(m) ? fmtNum(existencia(m).restante) : ''}"></label>
        <label class="campo">Avisar con (días)<input id="xAviso" inputmode="numeric" value="${m.avisoDias > 0 ? m.avisoDias : 7}"></label></div>
      <div class="fila" style="margin-top:.5rem"><label class="campo crece">Surtí (<span class="xPz">piezas</span>)<input id="xSurti" inputmode="decimal"></label><button type="button" class="btn" id="xSumar" style="align-self:flex-end">Sumar</button></div>
      <div id="xTxt" style="margin-top:.4rem;font-weight:600"></div>
      <label class="check" style="margin-top:.4rem"><input type="checkbox" id="mPend" ${m.pendienteSurtir > 0 ? 'checked' : ''}><span><b>⏳ Pendiente de surtir</b>
        <span class="t-chico" style="display:block">${m.pendienteSurtir > 0 ? `Desde el ${esc(fmtFecha(m.pendienteSurtir))}. Se te recuerda cada 3 días hasta que lo surtas.` : 'Márcalo si te lo recetaron y no lo había en la farmacia (aunque no haya cita registrada).'}</span></span></label>
      <label class="check" id="mPausaFila" style="margin:.2rem 0 0 1.6rem;${m.pendienteSurtir > 0 ? '' : 'display:none'}"><input type="checkbox" id="mPausa" ${m.pausarSinSurtir !== false ? 'checked' : ''}><span><b>Pausar sus recordatorios mientras no lo tenga</b>
        <span class="t-chico" style="display:block">No suena ni cuenta como toma omitida. Al marcar «Ya lo surtí» vuelve solo. Desmárcalo si aún te quedan.</span></span></label></div>
    <div><div class="t-seccion" style="margin:0 0 .3rem">Recordatorio</div>
      <label class="campo">Recordatorio por<select id="mCanal"><option value="">Como su ficha (${esc((CANALES.find(([v]) => v === (perfil(m.perfilId)?.canalMedicamentos || 'whatsapp')) || CANALES[0])[1])})</option>${CANALES.map(([v, t]) => `<option value="${v}" ${v === m.canal ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <div class="t-chico">Siempre aparece en su Google Calendar. Aquí eliges si además le llega por WhatsApp o correo.</div></div>
    <label class="check"><input type="checkbox" id="mRec" ${m.necesitaReceta ? 'checked' : ''}>Necesita receta: recordarme pedirla en la cita</label>
    <div id="mMedCaja" style="display:flex;flex-direction:column;gap:.5rem">
    <label class="campo">¿En qué consultas se pide? (especialidad) *<input id="mRecEn" value="${esc(m.recetaEn || '')}" placeholder="Medicina interna"></label>
    <div class="chips">${opcionesConsulta(m.perfilId).map((o) => `<button type="button" class="chip" data-recen="${esc(o)}">${esc(o)}</button>`).join('')}</div>
    <label class="campo">¿Qué médico la receta? (opcional)<select id="mMedico"><option value="">— Cualquier médico de esa especialidad —</option>${[...S.medicos].sort(porNombre).map((x) => `<option value="${esc(x.id)}" ${x.id === m.medicoId ? 'selected' : ''}>${esc(x.nombre)}${x.especialidad ? ` (${esc(x.especialidad)})` : ''}</option>`).join('')}</select></label>
    <div class="t-chico">Puedes elegir varias (por ejemplo, el especialista y Medicina general): saldrá en «Pedir receta de» de cada una. Si no eliges ninguna, no aparecerá en ninguna cita.</div></div>
    <label class="check"><input type="checkbox" id="mAct" ${m.activo !== false ? 'checked' : ''}>Tratamiento activo</label>
    ${o && !calendarioAuto() ? `<button type="button" class="btn ancho" id="mAlarma">${I('alarma')}Alarmas en mi calendario (.ics)</button>` : ''}
    <div class="error" id="mErr"></div>
    <div class="fila">${o ? '<button type="button" class="btn peligro crece" id="mBorrar">Borrar</button>' : ''}<button class="btn pri crece">Guardar</button></div></form>`, (h) => {
    const pintarHoras = () => {
      m.horarios.sort();
      $('#mHoras', h).innerHTML = m.horarios.length ? m.horarios.map((x, i) => `<div class="fila" style="padding:.15rem 0"><span class="hora">${esc(x)}</span><span class="crece t-chico">${esc(textoFrecuencia(m))}</span>
        ${o && !calendarioAuto() ? `<a class="btn chico" href="${esc(gcalMed({ ...m, id: o.id }, x))}" target="_blank" rel="noopener">${I('alarma')}Alarma</a>` : ''}
        <button type="button" class="btn chico" data-quitar="${i}" aria-label="Quitar">${I('cerrar')}</button></div>`).join('') : '<div class="t-chico">Sin horarios: no habrá avisos.</div>';
    };
    const pintarFrec = () => {
      $$('[data-frec]', h).forEach((b) => b.classList.toggle('on', b.dataset.frec === m.frecuencia));
      $$('[data-dia]', h).forEach((b) => b.classList.toggle('on', m.dias.includes(+b.dataset.dia)));
      $('#mDiasCaja', h).style.display = m.frecuencia === 'dias' ? '' : 'none';
      $('#mIntCaja', h).style.display = m.frecuencia === 'intervalo' ? '' : 'none';
      const f = frecuenciaDe(m);
      $('#mFrecTxt', h).textContent = m.frecuencia === 'dias' && !m.dias.length ? 'Toca los días en que se toma.'
        : f === 'intervalo' ? `Se toma ${textoFrecuencia(m)}, empezando el día de inicio.` : `Se toma: ${textoFrecuencia(m)}.`;
      pintarHoras();
    };
    $$('[data-frec]', h).forEach((b) => b.onclick = () => { m.frecuencia = b.dataset.frec; pintarFrec(); });
    $$('[data-dia]', h).forEach((b) => b.onclick = () => {
      const d = +b.dataset.dia;
      m.dias = m.dias.includes(d) ? m.dias.filter((x) => x !== d) : [...m.dias, d].sort();
      pintarFrec();
    });
    $$('[data-grupo]', h).forEach((b) => b.onclick = () => { m.dias = b.dataset.grupo.split(',').map(Number).sort(); pintarFrec(); });
    $('#mCada', h).oninput = () => { const n = parseInt($('#mCada', h).value, 10); m.cadaDias = n >= 2 && n <= 60 ? n : 2; pintarFrec(); };
    pintarFrec();
    $('#mPend', h).addEventListener('change', () => { $('#mPausaFila', h).style.display = $('#mPend', h).checked ? '' : 'none'; });
    // Al elegir un medicamento que ya tiene otro familiar, se copia su dosis (si aún no llenaste la tuya)
    $('#mNom', h).addEventListener('change', () => {
      const k = sinAcento($('#mNom', h).value.trim());
      const previo = [...S.medicamentos].reverse().find((x) => x.id !== m.id && sinAcento(x.nombre || '') === k);
      if (!previo || $('#dValor', h).value) return;
      $('#mNom', h).value = previo.nombre;
      if (previo.dosisCantidad) $('#dCant', h).value = previo.dosisCantidad;
      if (previo.dosisForma) $('#dForma', h).value = previo.dosisForma;
      if (previo.dosisValor) $('#dValor', h).value = previo.dosisValor;
      if (previo.dosisUnidad) $('#dUni', h).value = previo.dosisUnidad;
      $('#dValor', h).dispatchEvent(new Event('input'));
    });
    const leerDosis = () => {
      let v = $('#dValor', h).value.replace(/[^\d.,]/g, '').replace(',', '.');
      if (v !== $('#dValor', h).value) $('#dValor', h).value = v;
      if (v && !$('#dUni', h).value) $('#dUni', h).value = 'mg';
      const d = { dosisCantidad: $('#dCant', h).value, dosisForma: $('#dForma', h).value, dosisValor: v, dosisUnidad: v ? $('#dUni', h).value : '' };
      const vacia = !d.dosisCantidad && !d.dosisForma && !d.dosisValor;
      d.dosis = vacia ? (dosisVieja ? m.dosis : '') : componerDosis(d.dosisCantidad, d.dosisForma, d.dosisValor, d.dosisUnidad);
      $('#dTxt', h).textContent = vacia ? '' : 'Se toma: ' + d.dosis;
      return d;
    };
    ['#dCant', '#dForma', '#dUni'].forEach((s) => { $(s, h).onchange = leerDosis; });
    $('#dValor', h).oninput = leerDosis; leerDosis();
    // Repetidos y foto de la caja
    let fotoId = m.fotoId || '';
    const verDup = () => {
      const d = repetidos({ ...m, nombre: $('#mNom', h).value, perfilId: $('#mPer', h).value });
      $('#mDup', h).textContent = d.length ? `⚠️ Ya tiene activo: ${d.map((x) => x.nombre + (x.dosis ? ` (${x.dosis})` : '')).join(', ')}. Revisa que no sea el mismo medicamento dos veces; ante la duda, consulta a su médico.` : '';
    };
    $('#mNom', h).addEventListener('input', verDup); $('#mPer', h).addEventListener('change', verDup); verDup();
    $('#mVerFoto', h)?.addEventListener('click', () => verDocumento(fotoId));
    $('#mFoto', h).onchange = async () => {
      const file = $('#mFoto', h).files[0]; if (!file) return;
      if (!$('#mPer', h).value) { aviso('Elige primero el familiar'); return; }
      $('#mFotoTxt', h).textContent = 'Subiendo…';
      try {
        const bytes = await comprimirImagen(file);
        if (bytes.length > MAX_ARCHIVO) throw new Error('La foto pesa demasiado.');
        fotoId = D.subirDocumento(S.fid, conCuentas({ perfilId: $('#mPer', h).value, tipo: 'Otro', titulo: 'Caja · ' + ($('#mNom', h).value.trim() || 'medicamento'), fecha: Date.now(), notas: '', mime: 'image/jpeg' }), bytes);
        $('#mFotoTxt', h).textContent = 'Foto lista ✓ (toca Guardar)';
      } catch (e) { $('#mFotoTxt', h).textContent = 'Foto de la caja'; aviso(e.message); }
    };
    // Existencias
    let exist = { existencia: m.existencia || 0, existenciaFecha: m.existenciaFecha || 0 };
    const numero = (v) => parseFloat(String(v).replace(/[^\d.,]/g, '').replace(',', '.')) || 0;
    const pintarExist = () => {
      const forma = $('#dForma', h).value;
      $$('.xPz', h).forEach((x) => { x.textContent = forma ? pluralForma(forma, '2') : 'piezas'; });
      const ex = existencia({ ...m, ...leerDosis(), horarios: m.horarios, frecuencia: m.frecuencia, dias: m.dias, cadaDias: m.cadaDias, ...exist });
      const aviso = parseInt($('#xAviso', h).value, 10) || 7;
      $('#xTxt', h).textContent = ex ? (ex.restante <= 0 ? 'Ya no queda (según lo registrado).' : `Alcanza para ${ex.dias} día${ex.dias === 1 ? '' : 's'}.`) : '';
      $('#xTxt', h).style.color = ex && ex.dias <= aviso ? 'var(--ambar)' : 'var(--verde)';
    };
    $('#xQueda', h).oninput = () => { exist = { existencia: numero($('#xQueda', h).value), existenciaFecha: Date.now() }; pintarExist(); };
    $('#xAviso', h).oninput = pintarExist;
    $('#xSumar', h).onclick = () => {
      const n = numero($('#xSurti', h).value); if (!(n > 0)) return;
      const actual = existencia({ ...m, ...leerDosis(), ...exist })?.restante || 0;
      exist = { existencia: actual + n, existenciaFecha: Date.now() };
      $('#xQueda', h).value = fmtNum(actual + n); $('#xSurti', h).value = '';
      aviso('Sumado. Toca Guardar.'); pintarExist();
    };
    ['#dCant', '#dForma'].forEach((s) => $(s, h).addEventListener('change', pintarExist));
    pintarExist();
    const verMedico = () => { $('#mMedCaja', h).style.display = $('#mRec', h).checked ? '' : 'none'; };
    $('#mRec', h).onchange = verMedico; verMedico();
    // Se pueden elegir varias consultas (el especialista y Medicina general, por ejemplo)
    const pintarRecEn = () => {
      const l = consultas($('#mRecEn', h).value).map((x) => x.toLowerCase());
      $$('[data-recen]', h).forEach((b) => b.classList.toggle('on', l.includes(b.dataset.recen.toLowerCase())));
    };
    $$('[data-recen]', h).forEach((b) => b.onclick = () => {
      const l = consultas($('#mRecEn', h).value);
      const i = l.findIndex((x) => x.toLowerCase() === b.dataset.recen.toLowerCase());
      if (i >= 0) l.splice(i, 1); else l.push(b.dataset.recen);
      $('#mRecEn', h).value = l.join(', ');
      pintarRecEn();
    });
    $('#mRecEn', h).addEventListener('input', pintarRecEn);
    pintarRecEn();
    $('#mMedico', h).addEventListener('change', () => { if (!$('#mRecEn', h).value) $('#mRecEn', h).value = medico($('#mMedico', h).value)?.especialidad || ''; });
    $('#mHoras', h).addEventListener('click', (e) => { const b = e.target.closest('[data-quitar]'); if (b) { m.horarios.splice(+b.dataset.quitar, 1); pintarHoras(); } });
    $('#mAgregar', h).onclick = () => { const v = $('#mHora', h).value; if (v && !m.horarios.includes(v)) { m.horarios.push(v); pintarHoras(); } };
    $$('[data-cada]', h).forEach((b) => b.onclick = () => { m.horarios = horariosCada($('#mHora', h).value || '08:00', +b.dataset.cada); pintarHoras(); });
    $('#mAlarma', h)?.addEventListener('click', () => icsMed({ ...m, id: o.id }));
    $('#mBorrar', h)?.addEventListener('click', async () => {
      await cerrarHoja();
      if (await confirmar('¿Borrar el medicamento?', 'Se borrará para toda la familia.')) { D.borrar(S.fid, 'medicamentos', o.id); aviso('Medicamento borrado'); }
    });
    $('#fm', h).onsubmit = async (e) => {
      e.preventDefault();
      const datos = { perfilId: $('#mPer', h).value, nombre: $('#mNom', h).value.trim(), ...leerDosis(), horarios: m.horarios,
        inicio: deInputs($('#mIni', h).value), fin: deInputs($('#mFin', h).value), indicaciones: $('#mInd', h).value.trim(), activo: $('#mAct', h).checked,
        fotoId, existencia: exist.existencia, existenciaFecha: exist.existencia > 0 ? exist.existenciaFecha : 0, avisoDias: parseInt($('#xAviso', h).value, 10) || 7,
        frecuencia: m.frecuencia, dias: m.frecuencia === 'dias' ? m.dias : [], cadaDias: m.frecuencia === 'intervalo' ? m.cadaDias : 0,
        canal: $('#mCanal', h).value,
        pausarSinSurtir: $('#mPausa', h).checked,
        pendienteSurtir: $('#mPend', h).checked ? (m.pendienteSurtir > 0 ? m.pendienteSurtir : Date.now()) : 0,
        necesitaReceta: $('#mRec', h).checked, medicoId: $('#mRec', h).checked ? $('#mMedico', h).value : '',
        recetaEn: $('#mRec', h).checked ? $('#mRecEn', h).value.trim() : '' };
      if (m.frecuencia === 'dias' && !m.dias.length) { $('#mErr', h).textContent = 'Elige al menos un día de la semana.'; return; }
      if (m.frecuencia === 'intervalo' && !datos.inicio) { $('#mErr', h).textContent = 'Pon la fecha de inicio para contar los días.'; return; }
      if (!datos.perfilId) { $('#mErr', h).textContent = 'Elige el familiar.'; return; }
      if (!datos.nombre) { $('#mErr', h).textContent = 'Escribe el medicamento.'; return; }
      const nid = guardarReg('medicamentos', o?.id, datos);
      await cerrarHoja();
      aviso('Medicamento guardado');
      if (!o && datos.horarios.length && calendarioAuto()) aviso('Se agregará solo a Google Calendar');
      else if (!o && datos.horarios.length) {
        abrirHoja('¿Agregar alarma?', `<p>Para que suene aunque la app esté cerrada (${esc(textoFrecuencia(datos))}), agrega los horarios a tu calendario.</p>
          ${datos.horarios.map((x) => `<a class="btn ancho" href="${esc(gcalMed({ ...datos, id: nid }, x))}" target="_blank" rel="noopener">${I('alarma')}Google Calendar · ${esc(x)} h</a>`).join('')}
          <button class="btn ancho" id="aIcs">${I('bajar')}Todas en un archivo .ics</button><button class="btn ancho" data-cerrar-hoja>Ahora no</button>`,
        (h2) => { $('#aIcs', h2).onclick = () => icsMed({ ...datos, id: nid }); });
      }
    };
  });
}

const CANALES = [['whatsapp', 'WhatsApp'], ['correo', 'Correo'], ['ambos', 'WhatsApp y correo'], ['ninguno', 'Solo Google Calendar']];
const opcionesCanal = (sel) => CANALES.map(([v, t]) => `<option value="${v}" ${v === (sel || 'whatsapp') ? 'selected' : ''}>${t}</option>`).join('');

function formPerfil(id) {
  const o = id ? perfil(id) : null;
  const p = o ? { ...o } : { nombre: '', parentesco: '', fechaNac: 0, telefono: '', tipoSangre: '', alergias: '', padecimientos: '', seguro: '', notas: '', color: COLORES[S.perfiles.length % COLORES.length] };
  abrirHoja(o ? 'Editar familiar' : 'Nuevo familiar', `<form id="fp" style="display:flex;flex-direction:column;gap:.85rem" novalidate>
    <label class="campo">Nombre *<input id="pNom" value="${esc(p.nombre)}" autocomplete="off"></label>
    <div class="rejilla"><label class="campo">Parentesco<input id="pPar" value="${esc(p.parentesco)}" list="parentescos" placeholder="Mamá, Hijo…"></label>
      <label class="campo">Fecha de nacimiento<input id="pNac" type="date" value="${aInputFecha(p.fechaNac)}"></label></div>
    <datalist id="parentescos">${['Yo', 'Pareja', 'Hijo', 'Hija', 'Mamá', 'Papá', 'Hermano', 'Hermana', 'Abuelo', 'Abuela'].map((x) => `<option value="${x}">`).join('')}</datalist>
    <div class="rejilla"><label class="campo">Teléfono<input id="pTel" type="tel" value="${esc(p.telefono)}"></label>
      <label class="campo">Tipo de sangre<select id="pSan">${TIPOS_SANGRE.map((t) => `<option value="${t}" ${t === p.tipoSangre ? 'selected' : ''}>${t || 'No sé'}</option>`).join('')}</select></label></div>
    <div><div class="t-chico" style="font-weight:600;margin-bottom:.35rem">Color</div><div class="muestras">${COLORES.map((c) => `<button type="button" data-color="${c}" class="${c === p.color ? 'on' : ''}" style="background:${c}" aria-label="Color"></button>`).join('')}</div></div>
    <label class="campo">Alergias<textarea id="pAle" placeholder="Penicilina…">${esc(p.alergias)}</textarea></label>
    <label class="campo">Padecimientos<textarea id="pPad" placeholder="Hipertensión controlada…">${esc(p.padecimientos)}</textarea></label>
    <label class="campo">Seguro médico y póliza<input id="pSeg" value="${esc(p.seguro)}"></label>
    <label class="campo">Contacto de emergencia (nombre y teléfono)<input id="pCon" value="${esc(p.contactoEmergencia || '')}"></label>
    <label class="campo">Correo para recordatorios y Google Calendar (opcional)<input id="pGcal" type="email" value="${esc(p.correoCalendario || '')}" placeholder="Vacío = el correo con que entra a la app" autocomplete="off"></label>
    <div class="rejilla"><label class="campo">Recordatorios de medicamentos por<select id="pCanM">${opcionesCanal(p.canalMedicamentos)}</select></label>
      <label class="campo">Recordatorios de citas por<select id="pCanC">${opcionesCanal(p.canalCitas)}</select></label></div>
    <div class="t-chico" style="margin-top:-.4rem">El WhatsApp llega al teléfono de esta ficha; el correo, al correo de arriba.</div>
    <label class="campo">Notas<textarea id="pNot">${esc(p.notas)}</textarea></label>
    <div class="error" id="pErr"></div>
    <div class="fila">${o && S.esAdmin ? '<button type="button" class="btn peligro crece" id="pBorrar">Borrar</button>' : ''}<button class="btn pri crece">Guardar</button></div></form>`, (h) => {
    $$('[data-color]', h).forEach((b) => b.onclick = () => { p.color = b.dataset.color; $$('[data-color]', h).forEach((x) => x.classList.toggle('on', x === b)); });
    $('#pBorrar', h)?.addEventListener('click', async () => {
      await cerrarHoja();
      if (await confirmar(`¿Borrar a ${o.nombre}?`, 'Sus citas, medicamentos y documentos quedarán sin familiar asignado.')) { D.borrar(S.fid, 'perfiles', o.id); ir('familia'); aviso('Familiar borrado'); }
    });
    $('#fp', h).onsubmit = async (e) => {
      e.preventDefault();
      const datos = { ...p, nombre: $('#pNom', h).value.trim(), parentesco: $('#pPar', h).value.trim(), fechaNac: deInputs($('#pNac', h).value), telefono: $('#pTel', h).value.trim(),
        tipoSangre: $('#pSan', h).value, alergias: $('#pAle', h).value.trim(), padecimientos: $('#pPad', h).value.trim(), seguro: $('#pSeg', h).value.trim(), contactoEmergencia: $('#pCon', h).value.trim(), notas: $('#pNot', h).value.trim(), color: p.color,
        correoCalendario: $('#pGcal', h).value.trim().toLowerCase(), canalMedicamentos: $('#pCanM', h).value, canalCitas: $('#pCanC', h).value };
      if (datos.correoCalendario && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(datos.correoCalendario)) { $('#pErr', h).textContent = 'Revisa el correo de Google.'; return; }
      if (!datos.nombre) { $('#pErr', h).textContent = 'Escribe el nombre.'; return; }
      D.guardar(S.fid, 'perfiles', o?.id, datos);
      await cerrarHoja(); aviso('Familiar guardado');
    };
  });
}

function formMedico(id, alGuardar) {
  const o = id ? medico(id) : null;
  const m = o || { nombre: '', especialidad: '', telefono: '', direccion: '', correo: '', notas: '' };
  abrirHoja(o ? 'Médico' : 'Nuevo médico', `<form id="fd" style="display:flex;flex-direction:column;gap:.85rem" novalidate>
    <label class="campo">Nombre *<input id="dNom" value="${esc(m.nombre)}" placeholder="Dra. Sofía Ramírez"></label>
    <label class="campo">Especialidad<input id="dEsp" value="${esc(m.especialidad)}" list="especialidades"></label>
    <datalist id="especialidades">${ESPECIALIDADES_TODAS.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
    <label class="campo">Teléfono<input id="dTel" type="tel" value="${esc(m.telefono)}"></label>
    <label class="campo">Dirección o clínica<input id="dDir" value="${esc(m.direccion)}" list="slDir" autocapitalize="sentences" placeholder="Escribe y elige de la lista"></label>
    ${listaSugerencias('slDir', S.medicos.map((x) => x.direccion))}
    <label class="campo">Correo<input id="dCor" type="email" value="${esc(m.correo)}"></label>
    <div class="t-seccion" style="margin:.2rem 0 0">Para agendar citas</div>
    <div class="t-chico">Si las citas se piden con una asistente o en recepción, pon aquí su número. Si lo dejas vacío, se usa el del doctor.</div>
    <label class="campo">Asistente / recepción (nombre)<input id="dAgNom" value="${esc(m.agendaNombre || '')}" autocapitalize="words"></label>
    <label class="campo">Teléfono para citas<input id="dAgTel" type="tel" value="${esc(m.agendaTelefono || '')}"></label>
    <label class="check"><input type="checkbox" id="dAgWa" ${m.agendaWhatsapp !== false ? 'checked' : ''}><span>Ese número tiene WhatsApp</span></label>
    ${telCitas(m) ? `<div class="acciones"><a class="btn chico pri" href="${esc(urlTel(telCitas(m)))}">${I('tel')}Llamar para cita</a>${!m.agendaTelefono || m.agendaWhatsapp !== false ? `<a class="btn chico" href="${esc(urlWa(telCitas(m), textoAgendar(m)))}" target="_blank" rel="noopener">${I('chat')}Pedir cita por WhatsApp</a>` : ''}</div>` : ''}
    <label class="campo">Notas (horario, consultorio, costo…)<textarea id="dNot">${esc(m.notas)}</textarea></label>
    <div class="error" id="dErr"></div>
    <div class="fila">${o ? '<button type="button" class="btn peligro crece" id="dBorrar">Borrar</button>' : ''}<button class="btn pri crece">Guardar</button></div></form>`, (h) => {
    conectarLugar($('#dDir', h), 'slDir', S.medicos.map((x) => x.direccion));
    $('#dBorrar', h)?.addEventListener('click', async () => {
      await cerrarHoja();
      if (await confirmar('¿Borrar médico?', `Se quitará ${o.nombre} del directorio.`)) D.borrar(S.fid, 'medicos', o.id);
    });
    $('#fd', h).onsubmit = async (e) => {
      e.preventDefault();
      const datos = { nombre: $('#dNom', h).value.trim(), especialidad: $('#dEsp', h).value.trim(), telefono: $('#dTel', h).value.trim(), direccion: $('#dDir', h).value.trim(), correo: $('#dCor', h).value.trim(), notas: $('#dNot', h).value.trim(),
        agendaNombre: $('#dAgNom', h).value.trim(), agendaTelefono: $('#dAgTel', h).value.trim(), agendaWhatsapp: $('#dAgWa', h).checked };
      if (!datos.nombre) { $('#dErr', h).textContent = 'Escribe el nombre.'; return; }
      const nid = D.guardar(S.fid, 'medicos', o?.id, datos);
      await cerrarHoja(); aviso('Médico guardado');
      alGuardar?.({ ...datos, id: nid });
    };
  });
}

function formMedicion(perfilId) {
  abrirHoja('Nueva medición', `<label class="campo">Tipo<select id="xTip">${TIPOS_MEDICION.map((t) => `<option>${t}</option>`).join('')}</select></label>
    <label class="campo">Valor<input id="xVal" placeholder="72.5 · 120/80 · 98"></label>
    <div class="rejilla"><label class="campo">Fecha<input id="xFec" type="date" value="${aInputFecha(Date.now())}"></label><label class="campo">Hora<input id="xHor" type="time" value="${aInputHora(Date.now())}"></label></div>
    <div class="error" id="xErr"></div><button class="btn pri ancho" id="xOk">Guardar</button>`, (h) => {
    $('#xOk', h).onclick = async () => {
      const valor = $('#xVal', h).value.trim();
      if (!valor) { $('#xErr', h).textContent = 'Escribe el valor.'; return; }
      guardarReg('mediciones', '', { perfilId, tipo: $('#xTip', h).value, valor, fecha: deInputs($('#xFec', h).value, $('#xHor', h).value) });
      await cerrarHoja(); aviso('Medición guardada');
    };
  });
}

async function comprimirImagen(file) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { bmp = await new Promise((ok, mal) => { const im = new Image(); im.onload = () => ok(im); im.onerror = mal; im.src = URL.createObjectURL(file); }); }
  const lado = Math.max(bmp.width, bmp.height), k = lado > 1800 ? 1800 / lado : 1;
  const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
  cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
  const blob = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.82));
  return new Uint8Array(await blob.arrayBuffer());
}

/** Recupera lo que falte desde un respaldo (el .json del correo semanal o un .json.gz diario del servidor). */
async function restaurarRespaldo(archivo) {
  let r;
  try {
    let datos = new Uint8Array(await archivo.arrayBuffer());
    if (datos[0] === 0x1f && datos[1] === 0x8b) datos = new Uint8Array(await new Response(new Blob([datos]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    r = JSON.parse(new TextDecoder().decode(datos));
    if (r.app !== 'Salud Familiar' || !r.colecciones) throw new Error();
  } catch { aviso('Ese archivo no es un respaldo de Salud Familiar'); return; }
  if (!await confirmar('¿Restaurar desde este respaldo?', 'Solo se recupera lo que falte (lo que se haya borrado). No se cambia ni se borra nada de lo que ya existe.', 'Restaurar')) return;
  aviso('Restaurando…');
  const deB64 = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
  const aValor = (v) => Array.isArray(v) ? v.map(aValor) : v && typeof v === 'object' ? (Object.keys(v).length === 1 && v._bytes ? deB64(v._bytes) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, aValor(x)]))) : v;
  let n = 0;
  try {
    for (const [c, lista] of Object.entries(r.colecciones)) {
      const hay = await D.idsDe(S.fid, c);
      for (const o of lista) {
        if (!o.id || hay.has(o.id)) continue;
        if (c === 'documentos') {
          const b64 = r.archivos?.[o.id];
          if (!b64) continue; // el respaldo del correo no trae las fotos
          await D.restaurar(S.fid, c, o.id, aValor(o), deB64(b64));
        } else await D.restaurar(S.fid, c, o.id, aValor(o));
        n++;
      }
    }
    aviso(n ? `Se recuperaron ${n} registros` : 'No faltaba nada: todo está completo');
  } catch (e) { aviso(traducirError(e)); }
}

/** Une varias fotos en un solo archivo (una tras otra) y devuelve el tamaño de cada página. */
function unirFotos(fotos) {
  const total = new Uint8Array(fotos.reduce((a, f) => a + f.length, 0));
  let pos = 0;
  for (const f of fotos) { total.set(f, pos); pos += f.length; }
  return { bytes: total, paginas: fotos.map((f) => f.length) };
}
/** Separa las páginas de un documento de varias fotos. */
function partirFotos(bytes, paginas) {
  const res = []; let pos = 0;
  for (const n of paginas) { res.push(bytes.subarray(pos, pos + n)); pos += n; }
  return res;
}

function formDocumento(perfilInicial) {
  const archivos = []; // varias hojas: cada foto es una página, en el orden en que se agregan
  abrirHoja('Nuevo documento', `<label class="campo">Familiar *<select id="gPer">${opcionesPerfiles(perfilInicial || S.filtro || S.perfiles[0]?.id)}</select></label>
    <div class="rejilla"><label class="campo">Tipo<select id="gTip">${TIPOS_DOC.map((t) => `<option>${t}</option>`).join('')}</select></label>
      <label class="campo">Fecha<input id="gFec" type="date" value="${aInputFecha(Date.now())}"></label></div>
    <label class="campo">Título<input id="gTit" placeholder="Biometría hemática"></label>
    <label class="campo">Notas<textarea id="gNot"></textarea></label>
    <div class="fila envolver">
      <label class="btn crece" style="cursor:pointer">${I('camara')}<span id="gCamTxt">Tomar foto</span><input id="gCam" type="file" accept="image/*" capture="environment" class="oculto"></label>
      <label class="btn crece" style="cursor:pointer">${I('clip')}Fotos o PDF<input id="gArc" type="file" accept="image/*,application/pdf" multiple class="oculto"></label></div>
    <div id="gPrev" class="t-chico">Si la receta o el estudio tiene varias hojas, agrega una foto de cada una: quedan juntas en un solo documento. Las fotos se comprimen solas; máximo 6 MB en total.</div>
    <div class="error" id="gErr"></div>
    <button class="btn pri ancho" id="gOk">${I('ok')}Guardar</button>`, (h) => {
    const pintar = () => {
      const pdf = archivos.some((f) => f.type === 'application/pdf');
      $('#gCamTxt', h).textContent = archivos.length ? 'Otra foto' : 'Tomar foto';
      if (!archivos.length) return;
      const aviso2 = pdf && archivos.length > 1 ? '<div class="error">Un PDF se sube solo: quita las demás hojas o el PDF.</div>'
        : `<div>${pdf ? 'PDF listo para guardar' : archivos.length === 1 ? '1 foto. Puedes agregar más hojas al mismo documento.' : archivos.length + ' hojas en un solo documento'}</div>`;
      $('#gPrev', h).innerHTML = aviso2 + `<div class="fila" style="gap:.5rem;overflow-x:auto;padding:.3rem 0">${archivos.map((f, i) => `
        <div style="position:relative;flex:0 0 auto">
          ${f.type.startsWith('image/') ? `<img alt="Hoja ${i + 1}" src="${URL.createObjectURL(f)}" style="width:84px;height:112px;object-fit:cover;border-radius:10px">`
            : `<div class="caja" style="width:84px;height:112px;display:flex;align-items:center;justify-content:center">${I('doc')}PDF</div>`}
          <span style="position:absolute;left:0;bottom:0;background:#0009;color:#fff;padding:0 .4rem;border-radius:0 8px 0 10px">${i + 1}</span>
          <button class="btn chico" data-quitar="${i}" style="position:absolute;top:2px;right:2px;padding:.1rem .4rem;background:#0009;color:#fff;border:0">✕</button>
        </div>`).join('')}</div>`;
      $$('[data-quitar]', h).forEach((b) => b.onclick = () => { archivos.splice(Number(b.dataset.quitar), 1); pintar(); });
    };
    const elegir = (inp) => inp.onchange = () => {
      for (const f of inp.files) archivos.push(f);
      inp.value = '';
      if (archivos[0] && !$('#gTit', h).value) $('#gTit', h).value = archivos[0].name.replace(/\.[^.]+$/, '').slice(0, 60);
      pintar();
    };
    elegir($('#gCam', h)); elegir($('#gArc', h));
    $('#gOk', h).onclick = async () => {
      const err = $('#gErr', h);
      if (!$('#gPer', h).value) { err.textContent = 'Elige el familiar.'; return; }
      if (!archivos.length) { err.textContent = 'Toma una foto o elige un archivo.'; return; }
      $('#gOk', h).disabled = true; $('#gOk', h).textContent = 'Guardando…';
      try {
        let bytes, mime, paginas = [];
        if (archivos.every((f) => f.type.startsWith('image/'))) {
          const fotos = [];
          for (const f of archivos) fotos.push(await comprimirImagen(f));
          ({ bytes } = unirFotos(fotos)); mime = 'image/jpeg';
          if (fotos.length > 1) paginas = fotos.map((f) => f.length);
        } else if (archivos.length === 1 && archivos[0].type === 'application/pdf') {
          bytes = new Uint8Array(await archivos[0].arrayBuffer()); mime = 'application/pdf';
        } else throw new Error(archivos.length > 1 ? 'Para juntar varias hojas usa solo fotos (un PDF se sube solo).' : 'Solo fotos o PDF.');
        if (bytes.length > MAX_ARCHIVO) throw new Error(`El documento pesaría ${(bytes.length / 1048576).toFixed(1)} MB; el máximo es 6 MB. Usa menos hojas o súbelas en otro documento.`);
        D.subirDocumento(S.fid, conCuentas({ perfilId: $('#gPer', h).value, tipo: $('#gTip', h).value, titulo: $('#gTit', h).value.trim(), fecha: deInputs($('#gFec', h).value), notas: $('#gNot', h).value.trim(), mime, paginas }), bytes);
        await cerrarHoja(); aviso('Documento guardado');
      } catch (e) { err.textContent = e.message; $('#gOk', h).disabled = false; $('#gOk', h).textContent = 'Guardar'; }
    };
  });
}

/** Cambia título, tipo, fecha, notas o familiar sin volver a subir el archivo. */
function editarDocumento(d) {
  abrirHoja('Editar documento', `<label class="campo">Familiar<select id="ePer">${opcionesPerfiles(d.perfilId)}</select></label>
    <div class="rejilla"><label class="campo">Tipo<select id="eTip">${TIPOS_DOC.map((t) => `<option ${t === d.tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="campo">Fecha<input id="eFec" type="date" value="${aInputFecha(d.fecha || Date.now())}"></label></div>
    <label class="campo">Título<input id="eTit" value="${esc(d.titulo || '')}"></label>
    <label class="campo">Notas<textarea id="eNot">${esc(d.notas || '')}</textarea></label>
    <button class="btn pri ancho" id="eOk">${I('ok')}Guardar</button>`, (h) => {
    $('#eOk', h).onclick = async () => {
      const campos = conCuentas({ perfilId: $('#ePer', h).value, tipo: $('#eTip', h).value, fecha: deInputs($('#eFec', h).value), titulo: $('#eTit', h).value.trim(), notas: $('#eNot', h).value.trim() });
      D.actualizarDocumento(S.fid, d.id, campos).catch((e) => aviso(traducirError(e)));
      await cerrarHoja(); aviso('Documento actualizado');
    };
  });
}

function verDocumento(id) {
  const d = S.documentos.find((x) => x.id === id); if (!d) return;
  const varias = (d.paginas || []).length > 1;
  const esFoto = (d.mime || '').startsWith('image/');
  let url = null, blob = null, partes = [];
  abrirHoja(d.titulo || d.tipo, `<div class="t-chico">${esc([d.tipo, nombreDe(d.perfilId), fmtFecha(d.fecha), varias ? d.paginas.length + ' páginas' : ''].filter(Boolean).join(' · '))}</div>
    ${d.notas ? `<div class="caja">${esc(d.notas)}</div>` : ''}
    <div id="vCont" class="visor"><div class="vacio">Cargando…</div></div>
    ${esFoto ? `<button class="btn" id="vMeds" disabled style="width:100%">💊 Sacar medicamentos de esta receta</button>` : ''}
    ${esFoto ? `<div class="fila envolver">
      <label class="btn crece" style="cursor:pointer">${I('camara')}+ Página con foto<input id="vCam" type="file" accept="image/*" capture="environment" class="oculto"></label>
      <label class="btn crece" style="cursor:pointer">${I('clip')}+ Página de galería<input id="vGal" type="file" accept="image/*" multiple class="oculto"></label></div>` : ''}
    <div class="fila envolver"><button class="btn crece" id="vAbrir" disabled>${I('abrir')}${varias ? 'Abrir / imprimir' : 'Abrir'}</button><button class="btn crece" id="vComp" disabled>${I('compartir')}Compartir</button>
      <button class="btn crece" id="vEditar">${I('editar')}Editar</button><button class="btn peligro crece" id="vBorrar">${I('borrar')}Borrar</button></div>`, async (h) => {
    $('#vBorrar', h).onclick = async () => {
      await cerrarHoja();
      if (await confirmar('¿Borrar documento?', `Se borrará «${d.titulo || d.tipo}» para toda la familia.`)) { D.borrarDocumento(S.fid, d); aviso('Documento borrado'); }
    };
    $('#vEditar', h).onclick = async () => { await cerrarHoja(); editarDocumento(d); };
    // Agregar páginas: se suman al final del documento
    const agregar = (inp) => { if (inp) inp.onchange = async () => {
      const nuevos = [...inp.files]; inp.value = '';
      if (!nuevos.length) return;
      try {
        aviso('Agregando…');
        const actual = await D.bajarDocumento(S.fid, d);
        const antes = (d.paginas || []).length ? partirFotos(actual, d.paginas) : [actual];
        const fotos = [...antes];
        for (const f of nuevos) fotos.push(await comprimirImagen(f));
        const { bytes, paginas } = unirFotos(fotos);
        if (bytes.length > MAX_ARCHIVO) throw new Error(`El documento pesaría ${(bytes.length / 1048576).toFixed(1)} MB; el máximo es 6 MB.`);
        await D.reemplazarArchivo(S.fid, d, bytes, { mime: 'image/jpeg', paginas });
        await cerrarHoja(); aviso(nuevos.length === 1 ? 'Página agregada' : `${nuevos.length} páginas agregadas`);
      } catch (e) { aviso(traducirError(e)); }
    }; };
    agregar($('#vCam', h)); agregar($('#vGal', h));
    try {
      const bytes = await D.bajarDocumento(S.fid, d);
      const nombre = nombreArchivo(d.titulo || d.tipo);
      if (varias) {
        partes = partirFotos(bytes, d.paginas).map((p) => new Blob([p], { type: 'image/jpeg' }));
        const urls = partes.map((b) => URL.createObjectURL(b));
        $('#vCont', h).innerHTML = urls.map((u, i) => `<img alt="Página ${i + 1}" src="${u}" style="margin-bottom:.5rem">`).join('');
        // Abrir: una página con todas las hojas, lista para imprimir o guardar como PDF
        const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(d.titulo || d.tipo)}</title><style>body{margin:0}img{width:100%;display:block;page-break-after:always}</style></head><body>${urls.map((u) => `<img src="${u}">`).join('')}</body></html>`;
        $('#vAbrir', h).onclick = () => { const w = window.open(URL.createObjectURL(new Blob([html], { type: 'text/html' })), '_blank'); if (!w) aviso('Permite ventanas emergentes para abrirlo'); };
        $('#vComp', h).onclick = async () => {
          const files = partes.map((b, i) => new File([b], `${nombre} (${i + 1}).jpg`, { type: 'image/jpeg' }));
          if (navigator.canShare?.({ files })) { try { await navigator.share({ files, title: d.titulo }); } catch { /* cancelado */ } }
          else files.forEach((f) => descargar(f.name, f));
        };
      } else {
        blob = new Blob([bytes], { type: d.mime }); url = URL.createObjectURL(blob);
        $('#vCont', h).innerHTML = esFoto ? `<img alt="${esc(d.titulo)}" src="${url}">` : `<div class="caja">${I('doc')} Documento PDF · ${(bytes.length / 1048576).toFixed(1)} MB. Toca «Abrir» para verlo.</div>`;
        $('#vAbrir', h).onclick = () => { const w = window.open(url, '_blank'); if (!w) descargar(`${nombre}${d.mime === 'application/pdf' ? '.pdf' : '.jpg'}`, blob); };
        $('#vComp', h).onclick = async () => {
          const f = new File([blob], `${nombre}${d.mime === 'application/pdf' ? '.pdf' : '.jpg'}`, { type: d.mime });
          if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: d.titulo }); } catch { /* cancelado */ } }
          else descargar(f.name, blob);
        };
      }
      $('#vAbrir', h).disabled = false; $('#vComp', h).disabled = false;
      const vm = $('#vMeds', h);
      if (vm) { vm.disabled = false; vm.onclick = async () => { const fotos = varias ? partes : [blob]; await cerrarHoja(); medsDeReceta(d, fotos); }; }
    } catch (e) { $('#vCont', h).innerHTML = `<div class="error">${esc(traducirError(e))}</div>`; }
  });
}

// ======================================================================= Sacar medicamentos de una receta (foto)
// El texto se lee en el navegador (Tesseract, sin enviar la foto a nadie) y se reconoce «una tableta cada 24 horas
// durante 30 días». Igual que en la app: siempre se revisa antes de guardar.

let tesseract = null;
function cargarTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!tesseract) tesseract = new Promise((ok, mal) => {
    const sc = document.createElement('script');
    sc.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
    sc.onload = () => ok(window.Tesseract);
    sc.onerror = () => { tesseract = null; mal(new Error('No se pudo cargar el lector de recetas (revisa tu internet).')); };
    document.head.appendChild(sc);
  });
  return tesseract;
}

const FORMAS_REC = 'TABLETA|CAPSULA|GRAGEA|COMPRIMIDO|MILILITRO|ML|GOTA|APLICACION|SOBRE|AMPOLLETA|AMPULA|INHALACION|DISPARO|PARCHE|CUCHARADITA|CUCHARADA|SUPOSITORIO|OVULO|UNIDAD|PIEZA|INYECCION';
/** Mismo reconocimiento que la app (LectorReceta.kt). */
function analizarReceta(texto) {
  const t = String(texto).normalize('NFD').replace(/\p{M}+/gu, '').toUpperCase().replace(/\s+/g, ' ');
  const CADA = /CADA\s+(\d{1,3})\s*(?:HORAS|HORA|HRS|HR|H)\b(?:\s*\(\s*S\s*\))?(?:.{0,20}?(?:DURANTE|POR)\s+(\d{1,3})\s*(DIA|SEMANA|MES))?/g;
  const CANT = new RegExp(`(UNA Y MEDIA|UNO Y MEDIO|UNA|UNO|MEDIA|MEDIO|DOS|TRES|CUATRO|CINCO|\\d+(?:[.,/]\\d+)?)\\s*(?:\\(\\s*[OA]\\s*\\)\\s*)?(${FORMAS_REC})\\w*`, 'g');
  const COD = /(?<!\S)\d{3,5}\s+([A-Z][A-Z ]{2,})/g;
  const CORTE = /[.,:;(]|\s(?:TABLETAS?|CAPSULAS?|GRAGEAS?|SOLUCION|SUSPENSION|JARABE|CREMA|UNGUENTO|COMPRIMIDOS?|CADA|ENVASE|FRASCO|AMPOLLETAS?|GOTAS|DE LIBERACION|INYECTABLE|OFTALMICA|POLVO)\b/;
  const NYD = /([A-Z]{4,}(?:\s+[A-Z]{3,})?)\s+(\d+(?:[.,]\d+)?)\s*(MG|MCG|G|ML|UI)\b/g;
  const CONC = /(\d+(?:[.,]\d+)?)\s*(MG|MCG|G|ML|UI|%)\b/;
  const NO_NOM = ['CONTIENE', 'ENVASE', 'EQUIVALENTE', 'CADA', 'TABLETA', 'TABLETAS', 'CANTIDAD', 'SURTIR', 'DURANTE', 'ORAL'];
  const NO_COD = ['MG', 'MCG', 'ML', 'UI', 'G', 'FECHA', 'PRIMER', 'ENV', 'CON', 'DE'];
  const CUANTOS = { UNA: '1', UNO: '1', MEDIA: '½', MEDIO: '½', '1/2': '½', 'UNA Y MEDIA': '1½', 'UNO Y MEDIO': '1½', DOS: '2', TRES: '3', CUATRO: '4', CINCO: '5' };
  const FORMA = { CAPSULA: 'cápsula', COMPRIMIDO: 'tableta', MILILITRO: 'ml', ML: 'ml', APLICACION: 'aplicación', INHALACION: 'inhalación', INYECCION: 'inyección', AMPULA: 'ampolleta', OVULO: 'óvulo', PIEZA: 'unidad' };
  const res = []; let desde = 0;
  for (const m of t.matchAll(CADA)) {
    if (m.index < desde) continue;
    const v0 = Math.max(desde, m.index - 70);
    const qs = [...t.slice(v0, m.index).matchAll(CANT)]; const q = qs[qs.length - 1];
    const tramo = t.slice(desde, q ? v0 + q.index : m.index);
    desde = m.index + m[0].length;
    let nombre = '', resto = tramo;
    const cs = [...tramo.matchAll(COD)].filter((c) => !NO_COD.includes(c[1].trim().split(' ')[0]));
    if (cs.length) {
      const c = cs[cs.length - 1]; const crudo = c[1].slice(0, 90); const k = CORTE.exec(crudo);
      nombre = crudo.slice(0, k ? k.index : crudo.length).trim(); resto = tramo.slice(c.index);
    }
    if (nombre.length < 4) nombre = [...tramo.matchAll(NYD)].map((x) => x[1].trim()).filter((w) => !w.split(' ').some((p) => NO_NOM.includes(p))).pop() || '';
    if (nombre.length < 4) continue;
    const conc = CONC.exec(resto);
    const n = parseInt(m[2], 10) || 0;
    res.push({
      nombre: nombre.toLowerCase().replace(/^./, (x) => x.toUpperCase()),
      cantidad: q ? (CUANTOS[q[1]] || q[1].replace(',', '.')) : '',
      forma: q ? (FORMA[q[2]] || q[2].toLowerCase()) : '',
      valor: conc ? conc[1].replace(',', '.').replace(/\.0$/, '') : '',
      unidad: conc ? (conc[2] === 'UI' ? 'UI' : conc[2].toLowerCase()) : '',
      cadaHoras: Math.min(Math.max(parseInt(m[1], 10) || 24, 1), 168),
      dias: m[3] === 'SEMANA' ? n * 7 : m[3] === 'MES' ? n * 30 : n
    });
  }
  return res.filter((x, i) => res.findIndex((y) => sinAcento(y.nombre) === sinAcento(x.nombre)) === i);
}

async function medsDeReceta(d, fotos) {
  abrirHoja('Medicamentos de la receta', `<div class="t-chico">Para ${esc(nombreDe(d.perfilId))}</div>
    <div id="rCont"><div class="vacio">Leyendo la receta… <span id="rAv"></span><br><span class="t-chico">La primera vez tarda más: descarga el lector.</span></div></div>`, async (h) => {
    try {
      const T = await cargarTesseract();
      let texto = '';
      for (let i = 0; i < fotos.length; i++) {
        const r = await T.recognize(fotos[i], 'spa', { logger: (l) => { const a = $('#rAv', h); if (a && l.status === 'recognizing text') a.textContent = `página ${i + 1} de ${fotos.length} · ${Math.round(l.progress * 100)}%`; } });
        texto += '\n' + r.data.text;
      }
      const propios = S.medicamentos.filter((m) => m.perfilId === d.perfilId && m.activo !== false).map((m) => sinAcento(m.nombre));
      const lista = analizarReceta(texto).map((m) => ({ ...m, ya: propios.some((p) => p && (p.includes(sinAcento(m.nombre)) || sinAcento(m.nombre).includes(p))) }));
      if (!lista.length) {
        $('#rCont', h).innerHTML = '<div class="caja">No encontré medicamentos con indicaciones («una tableta cada 24 horas…»). Si la receta es a mano o la foto salió borrosa, agrégalos en Medicinas.</div>';
        return;
      }
      $('#rCont', h).innerHTML = `<div class="t-chico">Revisa cada dato con la receta en la mano. Lo que no palomees no se agrega.</div>
        ${lista.map((m, i) => `<div class="tarjeta">
          <label class="check"><input type="checkbox" class="rSel" data-i="${i}" ${m.ya ? '' : 'checked'}><b>${esc(m.nombre)}</b></label>
          ${m.ya ? '<div class="t-chico" style="color:var(--rojo)">Ya lo tiene registrado; palomea solo si quieres agregarlo otra vez.</div>' : ''}
          <label class="campo">Medicamento<input class="rNom" value="${esc(m.nombre)}"></label>
          <label class="campo">Dosis<input class="rDos" value="${esc(componerDosis(m.cantidad, m.forma, m.valor, m.unidad))}"></label>
          <div class="rejilla"><label class="campo">Cada (horas)<input class="rCada" type="number" min="1" value="${m.cadaHoras}"></label>
          <label class="campo">Días (vacío = sin fin)<input class="rDias" type="number" min="1" value="${m.dias || ''}"></label></div></div>`).join('')}
        <label class="campo">Primera toma del día<input id="rHora" type="time" value="08:00"></label>
        <label class="check"><input type="checkbox" id="rPend">Todavía no los surto (pendientes de surtir, no suenan hasta surtirlos)</label>
        <button class="btn primario" id="rOk" style="width:100%">Agregar</button>`;
      $('#rOk', h).onclick = async () => {
        const primera = $('#rHora', h).value || '08:00'; const hoy = inicioDia(Date.now()); let n = 0;
        $$('.tarjeta', $('#rCont', h)).forEach((tj, i) => {
          if (!$('.rSel', tj).checked) return;
          const nombre = $('.rNom', tj).value.trim(); if (!nombre) return;
          const m = lista[i]; const dosis = $('.rDos', tj).value.trim();
          const misma = dosis === componerDosis(m.cantidad, m.forma, m.valor, m.unidad);
          const horas = parseInt($('.rCada', tj).value, 10) || 24; const dias = parseInt($('.rDias', tj).value, 10) || 0;
          const intervalo = horas >= 48 && horas % 24 === 0;
          guardarReg('medicamentos', null, {
            perfilId: d.perfilId, nombre, dosis,
            dosisCantidad: misma ? m.cantidad : '', dosisForma: misma ? m.forma : '', dosisValor: misma ? m.valor : '', dosisUnidad: misma ? m.unidad : '',
            horarios: horas >= 24 ? [primera] : horariosCada(primera, horas),
            frecuencia: intervalo ? 'intervalo' : 'diario', dias: [], cadaDias: intervalo ? horas / 24 : 0,
            inicio: hoy, fin: dias > 0 ? sumarDias(hoy, dias - 1) : 0, indicaciones: '', activo: true, fotoId: d.id,
            pendienteSurtir: $('#rPend', h).checked ? Date.now() : 0, pausarSinSurtir: true
          });
          n++;
        });
        if (!n) { aviso('Palomea al menos uno'); return; }
        await cerrarHoja(); aviso(n === 1 ? 'Se agregó 1 medicamento' : `Se agregaron ${n} medicamentos`);
      };
    } catch (e) { $('#rCont', h).innerHTML = `<div class="error">${esc(e.message || traducirError(e))}</div>`; }
  });
}

function hojaProximas() {
  const ahora = Date.now();
  const l = S.citas.filter((c) => c.estado === 'Programada' && c.fecha > ahora - 2 * 36e5 && c.fecha - ahora < 864e5).sort((a, b) => a.fecha - b.fecha);
  const hoy = claveDia(ahora), hechas = new Set(S.tomas.filter((t) => t.dia === hoy).map((t) => t.id));
  const pend = tomasDeHoy('').filter(({ m, h }) => !hechas.has(idToma(m.id, hoy, h)) && inicioDia(ahora) + minutosDe(h) * 6e4 <= ahora);
  abrirHoja('Próximas 24 horas', `${l.length ? l.map((c) => tarjetaCita(c, false)).join('') : '<div class="vacio">Sin citas en las próximas 24 horas.</div>'}
    <div class="t-seccion">Tomas de hoy pendientes</div>
    ${pend.length ? pend.map(({ m, h }) => `<div class="tarjeta fila"><span class="hora">${esc(hora12(h))}</span><div class="crece">${esc(m.nombre)} · ${esc(nombreDe(m.perfilId))}</div></div>`).join('') : '<div class="vacio">Nada pendiente.</div>'}`);
}

// ======================================================================= Informes, gráficas, vacunas y gastos (igual que la app)

const ESTILO_INFORME = `body{font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#17212B;margin:24px;font-size:13px}
  h1{color:#0B5FA5;font-size:22px;margin:0 0 4px} h2{color:#0B5FA5;font-size:15px;border-bottom:2px solid #E3EEF9;padding-bottom:3px;margin:18px 0 8px}
  table{border-collapse:collapse;width:100%} th,td{border:1px solid #DCE3EA;padding:5px 7px;text-align:left;vertical-align:top} th{background:#F0F3F7}
  .rojo{color:#D93A4F;font-weight:700} .chico{color:#5B6773;font-size:11px} .datos td:first-child{width:32%;font-weight:600;background:#F8FAFC}
  .pie{margin-top:24px;color:#5B6773;font-size:10px;text-align:center}`;

/** Resumen médico de un familiar (para imprimir o guardar como PDF). */
function resumenHtml(p) {
  const ahora = Date.now();
  const activos = S.medicamentos.filter((m) => m.perfilId === p.id && m.activo !== false).sort(porNombre);
  const proximas = S.citas.filter((c) => c.perfilId === p.id && c.estado === 'Programada' && c.fecha >= ahora).sort((a, b) => a.fecha - b.fecha).slice(0, 5);
  const pasadas = S.citas.filter((c) => c.perfilId === p.id && (c.estado !== 'Programada' || c.fecha < ahora)).sort((a, b) => b.fecha - a.fecha).slice(0, 8);
  const vistos = new Set();
  const ultimas = S.mediciones.filter((m) => m.perfilId === p.id).sort((a, b) => b.fecha - a.fecha).filter((m) => !vistos.has(m.tipo) && vistos.add(m.tipo));
  const vac = S.vacunas.filter((v) => v.perfilId === p.id).sort((a, b) => b.fecha - a.fecha);
  const fila = (t, v, rojo) => v ? `<tr><td>${esc(t)}</td><td${rojo ? ' class="rojo"' : ''}>${esc(v)}</td></tr>` : '';
  const tabla = (cab, filas) => `<table><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr>${filas.join('')}</table>`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Resumen médico · ${esc(p.nombre)}</title><style>${ESTILO_INFORME}</style></head><body>
    <h1>Resumen médico</h1><div><b>${esc(p.nombre)}</b>${p.parentesco ? ' · ' + esc(p.parentesco) : ''}</div>
    <h2>Datos generales</h2><table class="datos">${fila('Edad', edad(p.fechaNac))}${fila('Fecha de nacimiento', fmtFecha(p.fechaNac))}${fila('Tipo de sangre', p.tipoSangre)}
      ${fila('Alergias', p.alergias || 'Ninguna registrada', !!p.alergias)}${fila('Padecimientos', p.padecimientos)}${fila('Seguro médico', p.seguro)}
      ${fila('Teléfono', p.telefono)}${fila('Contacto de emergencia', p.contactoEmergencia)}${fila('Notas', p.notas)}</table>
    <h2>Medicamentos actuales</h2>${activos.length ? tabla(['Medicamento', 'Dosis', 'Horario', 'Indicaciones'], activos.map((m) => `<tr><td><b>${esc(m.nombre)}</b></td><td>${esc(m.dosis)}</td><td>${esc([...(m.horarios || [])].sort().map(hora12).join(', '))} · ${esc(textoFrecuencia(m))}</td><td>${esc(m.indicaciones)}</td></tr>`)) : '<p class="chico">Sin medicamentos activos.</p>'}
    ${ultimas.length ? '<h2>Últimas mediciones</h2>' + tabla(['Medición', 'Valor', 'Fecha'], ultimas.map((m) => `<tr><td>${esc(m.tipo)}</td><td>${esc(m.valor)}</td><td>${esc(fmtFecha(m.fecha))}</td></tr>`)) : ''}
    ${vac.length ? '<h2>Vacunas</h2>' + tabla(['Vacuna', 'Dosis', 'Aplicada', 'Siguiente'], vac.map((v) => `<tr><td>${esc(v.nombre)}</td><td>${esc(v.dosis)}</td><td>${esc(fmtFecha(v.fecha))}</td><td>${esc(fmtFecha(v.proxima))}</td></tr>`)) : ''}
    ${proximas.length ? '<h2>Próximas citas</h2>' + tabla(['Fecha', 'Motivo', 'Médico', 'Lugar'], proximas.map((c) => `<tr><td>${esc(fmtFechaHora(c.fecha))}</td><td>${esc(c.motivo)}</td><td>${esc(medico(c.medicoId)?.nombre)}</td><td>${esc(c.lugar)}</td></tr>`)) : ''}
    ${pasadas.length ? '<h2>Consultas anteriores</h2>' + tabla(['Fecha', 'Motivo / médico', 'Diagnóstico', 'Indicaciones'], pasadas.map((c) => `<tr><td>${esc(fmtFecha(c.fecha))}<div class="chico">${esc(c.estado)}</div></td><td>${esc(c.motivo)}<div class="chico">${esc(medico(c.medicoId)?.nombre)}</div></td><td>${esc(c.diagnostico)}</td><td>${esc(c.indicaciones)}</td></tr>`)) : ''}
    <div class="pie">Generado el ${esc(fmtFechaHora(ahora))} · Salud Familiar · © Bonmen Systems<br>Esta información la registra la familia; no sustituye el expediente ni la indicación del médico.</div></body></html>`;
}

/** Ficha de emergencia en tamaño de tarjeta. */
function fichaHtml(p) {
  const activos = S.medicamentos.filter((m) => m.perfilId === p.id && m.activo !== false).sort(porNombre);
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Ficha de emergencia · ${esc(p.nombre)}</title><style>
    body{font-family:system-ui,-apple-system,Roboto,sans-serif;margin:16px;color:#17212B}
    .ficha{width:340px;border:3px solid #D93A4F;border-radius:14px;overflow:hidden}
    .cab{background:#D93A4F;color:#fff;padding:8px 12px;font-weight:800;font-size:15px;letter-spacing:.04em}
    .cuerpo{padding:10px 12px;font-size:12px;line-height:1.45} .nom{font-size:17px;font-weight:800}
    .sangre{display:inline-block;background:#D93A4F;color:#fff;border-radius:8px;padding:2px 8px;font-weight:800;font-size:15px}
    .rojo{color:#D93A4F;font-weight:800} b{color:#0B5FA5} .pie{font-size:9px;color:#5B6773;margin-top:6px}
  </style></head><body><div class="ficha"><div class="cab">✚ FICHA MÉDICA DE EMERGENCIA</div><div class="cuerpo">
    <div class="nom">${esc(p.nombre)}</div><div>${esc([edad(p.fechaNac), p.fechaNac ? 'Nac. ' + fmtFecha(p.fechaNac) : ''].filter(Boolean).join(' · '))}</div>
    ${p.tipoSangre ? `<div style="margin:4px 0">Tipo de sangre: <span class="sangre">${esc(p.tipoSangre)}</span></div>` : ''}
    <div><b>Alergias:</b> <span class="rojo">${esc(p.alergias || 'Ninguna conocida')}</span></div>
    ${p.padecimientos ? `<div><b>Padecimientos:</b> ${esc(p.padecimientos)}</div>` : ''}
    ${activos.length ? `<div><b>Medicamentos:</b> ${esc(activos.map((m) => m.nombre + (m.dosis ? ' ' + m.dosis : '')).join('; '))}</div>` : ''}
    ${p.seguro ? `<div><b>Seguro:</b> ${esc(p.seguro)}</div>` : ''}
    ${p.contactoEmergencia ? `<div><b>En emergencia avisar a:</b> ${esc(p.contactoEmergencia)}</div>` : ''}
    <div class="pie">Actualizada el ${esc(fmtFecha(Date.now()))} · Salud Familiar · Bonmen Systems</div></div></div></body></html>`;
}

/** Abre el diálogo de impresión del navegador (ahí se elige «Guardar como PDF»). */
function imprimirHtml(html) {
  const marco = document.createElement('iframe');
  marco.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(marco);
  const d = marco.contentDocument; d.open(); d.write(html); d.close();
  setTimeout(() => { try { marco.contentWindow.focus(); marco.contentWindow.print(); } catch { /* */ } setTimeout(() => marco.remove(), 60000); }, 350);
}

function hojaEmergencia(p) {
  abrirHoja('Ficha de emergencia', `<div class="tarjeta" style="border:3px solid #D93A4F;padding:0;overflow:hidden">
      <div style="background:#D93A4F;color:#fff;font-weight:800;padding:.6rem .9rem">✚ FICHA MÉDICA DE EMERGENCIA</div>
      <div style="padding:.8rem .9rem;display:flex;flex-direction:column;gap:.35rem">
        <div style="font-size:1.4rem;font-weight:800">${esc(p.nombre)}</div>
        <div>${esc([edad(p.fechaNac), p.fechaNac ? 'Nac. ' + fmtFecha(p.fechaNac) : ''].filter(Boolean).join(' · '))}</div>
        ${p.tipoSangre ? `<div style="font-size:1.1rem">Tipo de sangre: <b style="background:#D93A4F;color:#fff;border-radius:.5rem;padding:.05rem .5rem;font-size:1.3rem">${esc(p.tipoSangre)}</b></div>` : ''}
        <div><b style="color:var(--pri)">Alergias</b><div style="color:#D93A4F;font-weight:800;font-size:1.2rem">${esc(p.alergias || 'Ninguna conocida')}</div></div>
        ${p.padecimientos ? `<div><b style="color:var(--pri)">Padecimientos</b><div>${esc(p.padecimientos)}</div></div>` : ''}
        ${S.medicamentos.some((m) => m.perfilId === p.id && m.activo !== false) ? `<div><b style="color:var(--pri)">Medicamentos</b>${S.medicamentos.filter((m) => m.perfilId === p.id && m.activo !== false).sort(porNombre).map((m) => `<div>• ${esc(m.nombre)}${m.dosis ? ' · ' + esc(m.dosis) : ''}</div>`).join('')}</div>` : ''}
        ${p.seguro ? `<div><b style="color:var(--pri)">Seguro médico</b><div>${esc(p.seguro)}</div></div>` : ''}
        ${p.contactoEmergencia ? `<div><b style="color:var(--pri)">En emergencia avisar a</b><div style="font-size:1.1rem">${esc(p.contactoEmergencia)}</div></div>` : ''}
      </div></div>
    <div class="t-chico">Toma captura de pantalla para ponerla como fondo de la pantalla bloqueada, o guárdala en PDF para imprimirla en tamaño cartera.</div>
    ${p.contactoEmergencia ? '' : '<div class="t-chico">Agrega un contacto de emergencia en «Editar».</div>'}
    <button class="btn pri ancho" id="eImp">${I('bajar')}Guardar en PDF / imprimir</button>`, (h) => { $('#eImp', h).onclick = () => imprimirHtml(fichaHtml(p)); });
}

/** "120/80" → [120, 80] · "72.5" → [72.5]. */
const valoresMedicion = (v) => (String(v).match(/\d+(?:[.,]\d+)?/g) || []).slice(0, 2).map((x) => parseFloat(x.replace(',', '.')));

/** Una gráfica de línea por tipo de medición (presión: sistólica y diastólica). */
function graficasMediciones(lista) {
  const tipos = [...new Set(lista.map((m) => m.tipo))];
  return tipos.map((tipo) => {
    const pts = lista.filter((m) => m.tipo === tipo).sort((a, b) => a.fecha - b.fecha).slice(-30)
      .map((m) => ({ m, v: valoresMedicion(m.valor) })).filter((x) => x.v.length);
    if (pts.length < 2) return '';
    const todos = pts.flatMap((x) => x.v), min = Math.min(...todos), max = Math.max(...todos), rango = max - min || 1;
    const W = 300, H = 110, series = Math.max(...pts.map((x) => x.v.length));
    const colores = ['var(--pri)', 'var(--rojo)'];
    let svg = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:8rem;margin-top:.4rem" preserveAspectRatio="none">`;
    for (let k = 0; k <= 2; k++) svg += `<line x1="0" x2="${W}" y1="${(H * k) / 2}" y2="${(H * k) / 2}" stroke="var(--borde)" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
    for (let s = 0; s < series; s++) {
      const xy = pts.map((x, i) => x.v[s] === undefined ? null : [(W * i) / (pts.length - 1), H - ((x.v[s] - min) / rango * (H - 12) + 6)]).filter(Boolean);
      svg += `<polyline fill="none" stroke="${colores[s % 2]}" stroke-width="2.5" vector-effect="non-scaling-stroke" points="${xy.map((p) => p.join(',')).join(' ')}"/>`;
      svg += xy.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="${colores[s % 2]}"/>`).join('');
    }
    svg += '</svg>';
    return `<div class="tarjeta"><div class="fila"><b class="crece">${esc(tipo)}</b><span class="t-chico">Último: ${esc(pts[pts.length - 1].m.valor)}</span></div>${svg}
      <div class="fila t-chico"><span class="crece">${esc(fmtFecha(pts[0].m.fecha))}</span><span>mín ${fmtNum(min)} · máx ${fmtNum(max)}</span></div></div>`;
  }).join('');
}

/** Tomas registradas / tomas que tocaban en los últimos días (solo horas ya pasadas). */
/** En pausa: pendiente de surtir y se eligió no recordarlo mientras tanto (no lo tiene). */
const enPausa = (m) => m.pendienteSurtir > 0 && m.pausarSinSurtir !== false;

function cumplimiento(perfilId, dias = 7) {
  const ahora = Date.now(), hoy = inicioDia(ahora);
  const hechas = new Set(S.tomas.map((t) => idToma(t.medId, t.dia, t.hora)));
  let esperadas = 0, tomadas = 0;
  for (let k = 0; k < dias; k++) {
    const d = sumarDias(hoy, -k), clave = claveDia(d);
    for (const m of S.medicamentos) {
      if (m.activo === false || (perfilId && m.perfilId !== perfilId)) continue;
      if (m.inicio && inicioDia(m.inicio) > d) continue;
      if (m.fin && inicioDia(m.fin) < d) continue;
      if (!tocaEnDia(m, d)) continue;
      if (enPausa(m) && inicioDia(m.pendienteSurtir) <= d) continue; // sin medicamento: no cuenta como omitida
      for (const h of m.horarios || []) {
        if (d + minutosDe(h) * 6e4 > ahora) continue;
        esperadas++;
        if (hechas.has(idToma(m.id, clave, h))) tomadas++;
      }
    }
  }
  return { tomadas, esperadas };
}
function tarjetaCumplimiento(titulo, { tomadas, esperadas }) {
  if (!esperadas) return '';
  const pct = Math.floor((tomadas * 100) / esperadas);
  const color = pct >= 90 ? 'var(--verde)' : pct >= 70 ? 'var(--ambar)' : 'var(--rojo)';
  return `<div class="tarjeta"><div class="fila"><b class="crece">${esc(titulo)}</b><b style="color:${color};font-size:1.15rem">${pct} %</b></div>
    <div class="progreso"><div style="width:${pct}%;background:${color}"></div></div>
    <div class="t-chico">${tomadas} de ${esperadas} tomas marcadas como tomadas en los últimos 7 días</div></div>`;
}

const claveNombre = (t) => sinAcento(String(t || '').trim()).split(/[^a-z0-9]+/).find(Boolean) || '';
/** Otros medicamentos activos del mismo familiar con el mismo nombre (posible duplicado). */
function repetidos(m) {
  const k = claveNombre(m.nombre); if (k.length < 3) return [];
  return S.medicamentos.filter((x) => x.id !== m.id && x.activo !== false && x.perfilId === m.perfilId && claveNombre(x.nombre) === k);
}

// ---- Celulares aprobados (solo administrador)
function tarjetasCelulares(f) {
  const max = f.maxCelulares || 2, on = !!f.aprobarCelulares;
  const esteId = `${S.usuario.uid}_${D.idCelular?.() || ''}`;
  const lista = [...S.dispositivos].sort((a, b) => (a.estado === 'aprobado') - (b.estado === 'aprobado') || (b.ultimo || 0) - (a.ultimo || 0));
  const config = `<div class="tarjeta"><div class="fila"><div class="crece"><b>Pedir mi aprobación para celulares nuevos</b>
      <div class="t-chico">${on ? 'Cada celular o navegador nuevo queda en espera hasta que lo apruebes. Aunque alguien tenga el APK y una contraseña, no entra sin tu permiso.' : 'Apagado: cualquier celular entra con la cuenta y contraseña.'}</div></div>
      <input type="checkbox" style="width:1.6rem;height:1.6rem;accent-color:var(--pri);flex:none" data-cambio="aprobarCelulares" ${on ? 'checked' : ''} aria-label="Pedir aprobación"></div>
    ${on ? `<div class="t-chico" style="margin-top:.5rem">Máximo de celulares por cuenta</div><div class="chips">${[1, 2, 3].map((n) => `<button class="chip ${n === max ? 'on' : ''}" data-acc="maxCelulares" data-id="${n}">${n}</button>`).join('')}</div>` : ''}</div>`;
  return config + lista.map((d) => {
    const pend = d.estado !== 'aprobado', este = d.id === esteId;
    const cuenta = f.miembrosInfo?.[d.uid]?.nombre || d.email || '';
    return `<article class="tarjeta ${pend ? 'franja' : ''}" style="--color:var(--ambar)"><div class="fila">
      <span style="color:${pend ? 'var(--ambar)' : 'var(--pri)'}">${I(d.app === 'Web' ? 'web' : 'celular')}</span>
      <div class="crece"><b>${esc(d.nombre || 'Celular')}${este ? ' (este)' : ''}</b>
        <div class="t-chico">${esc([cuenta, d.app, d.ultimo ? 'Último uso: ' + fmtFechaHora(d.ultimo) : ''].filter(Boolean).join(' · '))}</div></div>
      <span class="eti ${pend ? 'ambar' : 'verde'}">${pend ? 'Espera aprobación' : 'Aprobado'}</span></div>
      <div class="fila" style="margin-top:.5rem">${pend ? `<button class="btn chico pri" data-acc="aprobarCel" data-id="${esc(d.id)}">Aprobar</button>` : ''}
        ${este ? '' : `<button class="btn chico peligro" data-acc="quitarCel" data-id="${esc(d.id)}">${pend ? 'Rechazar' : 'Quitar'}</button>`}</div></article>`;
  }).join('');
}

// ---- Vacunas
const VACUNAS_COMUNES = ['Influenza', 'COVID-19', 'Neumococo', 'Tétanos (Td)', 'Hepatitis B', 'Herpes zóster', 'VPH', 'Sarampión (SRP)'];
const DOSIS_VACUNA = ['Única', '1.ª dosis', '2.ª dosis', '3.ª dosis', 'Refuerzo', 'Anual'];
function etiquetaProxima(v) {
  if (!v.proxima) return '';
  const ahora = Date.now(), cls = v.proxima < ahora ? 'rojo' : v.proxima - ahora < 30 * 864e5 ? 'ambar' : 'azul';
  return `<span class="eti ${cls}">${v.proxima < ahora ? 'Pendiente desde ' : 'Siguiente: '}${esc(fmtFecha(v.proxima))}</span>`;
}
function tarjetaVacuna(v) {
  return `<article class="tarjeta franja click" style="--color:${esc(colorDe(v.perfilId))}" data-acc="vacuna" data-id="${esc(v.id)}"><div class="fila">
    <span style="color:var(--sec)">${I('ok')}</span><div class="crece"><div class="t-titulo">${esc(v.nombre)}${v.dosis ? ' · ' + esc(v.dosis) : ''}</div>
    <div class="t-chico">${esc([nombreDe(v.perfilId), v.fecha ? 'Aplicada ' + fmtFecha(v.fecha) : '', v.lugar].filter(Boolean).join(' · '))}</div>
    ${v.proxima ? `<div style="margin-top:.3rem">${etiquetaProxima(v)}</div>` : ''}</div></div></article>`;
}
VISTAS.vacunas = () => {
  const lista = S.vacunas.filter((v) => !S.filtro || v.perfilId === S.filtro).sort((a, b) => b.fecha - a.fecha);
  const pend = lista.filter((v) => v.proxima && v.proxima - Date.now() < 30 * 864e5).sort((a, b) => a.proxima - b.proxima);
  return {
    titulo: 'Vacunas', atras: true, fab: ['Vacuna', 'vacuna', ''],
    html: `${chipsPerfiles(S.filtro)}
      ${pend.length ? `<div class="t-seccion">Por aplicar (próximos 30 días)</div>${pend.map(tarjetaVacuna).join('')}<div class="t-seccion">Todas</div>` : ''}
      ${lista.length ? lista.map(tarjetaVacuna).join('') : '<div class="vacio">Sin vacunas registradas. Toca «Vacuna» para agregar.</div>'}`
  };
};
function formVacuna(id, perfilInicial) {
  const o = id ? S.vacunas.find((v) => v.id === id) : null;
  const v = o || { perfilId: perfilInicial || S.filtro || S.perfiles[0]?.id || '', nombre: '', dosis: '', fecha: Date.now(), proxima: 0, lugar: '', lote: '', notas: '' };
  abrirHoja(o ? 'Vacuna' : 'Nueva vacuna', `<form id="fv" style="display:flex;flex-direction:column;gap:.85rem" novalidate>
    <label class="campo">Familiar *<select id="vPer">${opcionesPerfiles(v.perfilId)}</select></label>
    <label class="campo">Vacuna *<input id="vNom" value="${esc(v.nombre)}" placeholder="Influenza"></label>
    <div class="chips">${VACUNAS_COMUNES.map((n) => `<button type="button" class="chip" data-vac="${esc(n)}">${esc(n)}</button>`).join('')}</div>
    <label class="campo">Dosis<select id="vDos"><option value="">—</option>${DOSIS_VACUNA.map((d) => `<option ${d === v.dosis ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
    <div class="rejilla"><label class="campo">Se aplicó<input id="vFec" type="date" value="${aInputFecha(v.fecha)}"></label>
      <label class="campo">Siguiente dosis (opcional)<input id="vPro" type="date" value="${aInputFecha(v.proxima)}"></label></div>
    <div class="chips">${[['En 1 mes', 1], ['En 6 meses', 6], ['En 1 año', 12], ['En 10 años', 120]].map(([t, n]) => `<button type="button" class="chip" data-meses="${n}">${t}</button>`).join('')}</div>
    <label class="campo">Lugar<input id="vLug" value="${esc(v.lugar)}"></label>
    <label class="campo">Lote (opcional)<input id="vLot" value="${esc(v.lote)}"></label>
    <label class="campo">Notas<textarea id="vNot">${esc(v.notas)}</textarea></label>
    <div class="error" id="vErr"></div>
    <div class="fila">${o ? '<button type="button" class="btn peligro crece" id="vBorrar">Borrar</button>' : ''}<button class="btn pri crece">Guardar</button></div></form>`, (h) => {
    $$('[data-vac]', h).forEach((b) => b.onclick = () => { $('#vNom', h).value = b.dataset.vac; });
    $$('[data-meses]', h).forEach((b) => b.onclick = () => {
      const d = new Date(deInputs($('#vFec', h).value) || Date.now()); d.setMonth(d.getMonth() + +b.dataset.meses);
      $('#vPro', h).value = aInputFecha(d.getTime());
    });
    $('#vBorrar', h)?.addEventListener('click', async () => {
      await cerrarHoja();
      if (await confirmar('¿Borrar vacuna?', `Se borrará ${o.nombre} para toda la familia.`)) D.borrar(S.fid, 'vacunas', o.id);
    });
    $('#fv', h).onsubmit = async (e) => {
      e.preventDefault();
      const datos = { perfilId: $('#vPer', h).value, nombre: $('#vNom', h).value.trim(), dosis: $('#vDos', h).value, fecha: deInputs($('#vFec', h).value) || 0,
        proxima: deInputs($('#vPro', h).value) || 0, lugar: $('#vLug', h).value.trim(), lote: $('#vLot', h).value.trim(), notas: $('#vNot', h).value.trim() };
      if (!datos.perfilId) { $('#vErr', h).textContent = 'Elige el familiar.'; return; }
      if (!datos.nombre) { $('#vErr', h).textContent = 'Escribe la vacuna.'; return; }
      guardarReg('vacunas', o?.id, datos);
      await cerrarHoja(); aviso('Vacuna guardada');
    };
  });
}

// ---- Gastos médicos
const CATEGORIAS_GASTO = ['Consulta', 'Medicamento', 'Estudio', 'Hospital', 'Dental', 'Óptica', 'Otro'];
const pesos = (n) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const anioDe = (ms) => new Date(ms).getFullYear();
VISTAS.gastos = () => {
  const actual = anioDe(Date.now());
  if (!S.anioGastos) S.anioGastos = actual;
  const anios = [...new Set([...S.gastos.map((g) => anioDe(g.fecha)), actual])].sort((a, b) => b - a);
  const lista = S.gastos.filter((g) => (!S.filtro || g.perfilId === S.filtro) && anioDe(g.fecha) === S.anioGastos).sort((a, b) => b.fecha - a.fecha);
  const total = lista.reduce((s, g) => s + (g.monto || 0), 0), reemb = lista.filter((g) => g.reembolsable).reduce((s, g) => s + (g.monto || 0), 0);
  const porCat = Object.entries(lista.reduce((o, g) => { o[g.categoria] = (o[g.categoria] || 0) + (g.monto || 0); return o; }, {})).sort((a, b) => b[1] - a[1]);
  return {
    titulo: 'Gastos médicos', atras: true, fab: ['Gasto', 'gasto', ''],
    html: `${chipsPerfiles(S.filtro)}
      <div class="chips">${anios.map((a) => `<button class="chip ${a === S.anioGastos ? 'on' : ''}" data-acc="anioGastos" data-id="${a}">${a}</button>`).join('')}</div>
      <div class="tarjeta"><div class="t-chico">Total ${S.anioGastos} · ${S.filtro ? esc(nombreDe(S.filtro)) : 'toda la familia'}</div>
        <div style="font-size:1.6rem;font-weight:700;color:var(--pri)">${pesos(total)}</div>
        ${reemb ? `<div class="t-chico">Reembolsable por el seguro: ${pesos(reemb)}</div>` : ''}
        ${porCat.map(([c, m]) => `<div class="fila" style="padding:.1rem 0"><span class="crece">${esc(c)}</span><b>${pesos(m)}</b></div>`).join('')}</div>
      ${lista.length ? lista.map((g) => `<article class="tarjeta franja click" style="--color:${esc(colorDe(g.perfilId))}" data-acc="gasto" data-id="${esc(g.id)}"><div class="fila">
        <div class="crece"><div class="t-titulo">${esc(g.concepto || g.categoria)}</div><div class="t-chico">${esc([g.categoria, nombreDe(g.perfilId), fmtFecha(g.fecha)].join(' · '))}</div>
        ${g.reembolsable ? '<div style="margin-top:.3rem"><span class="eti verde">Reembolsable</span></div>' : ''}</div><b>${pesos(g.monto)}</b></div></article>`).join('')
        : `<div class="vacio">Sin gastos en ${S.anioGastos}. Toca «Gasto» para agregar consultas, medicamentos o estudios.</div>`}`
  };
};
function formGasto(id, perfilInicial) {
  const o = id ? S.gastos.find((g) => g.id === id) : null;
  const g = o || { perfilId: perfilInicial || S.filtro || S.perfiles.find((p) => p.parentesco === 'Yo')?.id || S.perfiles[0]?.id || '', concepto: '', categoria: 'Consulta', monto: 0, fecha: Date.now(), reembolsable: false, notas: '' };
  abrirHoja(o ? 'Gasto' : 'Nuevo gasto', `<form id="fg" style="display:flex;flex-direction:column;gap:.85rem" novalidate>
    <label class="campo">Familiar *<select id="gaPer">${opcionesPerfiles(g.perfilId)}</select></label>
    <label class="campo">Concepto<input id="gaCon" value="${esc(g.concepto)}" placeholder="Consulta cardiólogo"></label>
    <label class="campo">Categoría<select id="gaCat">${CATEGORIAS_GASTO.map((c) => `<option ${c === g.categoria ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
    <div class="rejilla"><label class="campo">Monto (MXN) *<input id="gaMon" inputmode="decimal" value="${g.monto ? fmtNum(g.monto) : ''}"></label>
      <label class="campo">Fecha<input id="gaFec" type="date" value="${aInputFecha(g.fecha)}"></label></div>
    <label class="check"><input type="checkbox" id="gaRee" ${g.reembolsable ? 'checked' : ''}>Reembolsable por el seguro</label>
    <label class="campo">Notas (factura, folio…)<textarea id="gaNot">${esc(g.notas)}</textarea></label>
    <div class="error" id="gaErr"></div>
    <div class="fila">${o ? '<button type="button" class="btn peligro crece" id="gaBorrar">Borrar</button>' : ''}<button class="btn pri crece">Guardar</button></div></form>`, (h) => {
    $('#gaBorrar', h)?.addEventListener('click', async () => {
      await cerrarHoja();
      if (await confirmar('¿Borrar gasto?', 'Se borrará este gasto.')) D.borrar(S.fid, 'gastos', o.id);
    });
    $('#fg', h).onsubmit = async (e) => {
      e.preventDefault();
      const monto = parseFloat(String($('#gaMon', h).value).replace(/[^\d.,]/g, '').replace(',', '.')) || 0;
      const datos = { perfilId: $('#gaPer', h).value, concepto: $('#gaCon', h).value.trim(), categoria: $('#gaCat', h).value, monto,
        fecha: deInputs($('#gaFec', h).value) || Date.now(), reembolsable: $('#gaRee', h).checked, notas: $('#gaNot', h).value.trim() };
      if (!datos.perfilId) { $('#gaErr', h).textContent = 'Elige el familiar.'; return; }
      if (!(monto > 0)) { $('#gaErr', h).textContent = 'Escribe el monto.'; return; }
      guardarReg('gastos', o?.id, datos);
      await cerrarHoja(); aviso('Gasto guardado');
    };
  });
}

// ---- Exportar a Excel (formato XML de Excel 2003, una hoja por tipo de registro)
function exportarExcel() {
  const x = (t) => esc(t).replace(/\n/g, '&#10;');
  const f = (ms) => { if (!ms) return ''; const d = new Date(ms); return `${claveDia(ms)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const fd = (ms) => ms ? claveDia(ms) : '';
  const medNom = (id) => S.medicamentos.find((m) => m.id === id)?.nombre || '';
  const hojas = {
    Familiares: [['Nombre', 'Parentesco', 'Nacimiento', 'Teléfono', 'Sangre', 'Alergias', 'Padecimientos', 'Seguro', 'Contacto de emergencia', 'Notas'],
      ...[...S.perfiles].sort(porNombre).map((p) => [p.nombre, p.parentesco, fd(p.fechaNac), p.telefono, p.tipoSangre, p.alergias, p.padecimientos, p.seguro, p.contactoEmergencia, p.notas])],
    Citas: [['Fecha', 'Familiar', 'Motivo', 'Médico', 'Lugar', 'Estado', 'Notas', 'Diagnóstico', 'Indicaciones'],
      ...[...S.citas].sort((a, b) => b.fecha - a.fecha).map((c) => [f(c.fecha), nombreDe(c.perfilId), c.motivo, medico(c.medicoId)?.nombre, c.lugar, c.estado, c.notas, c.diagnostico, c.indicaciones])],
    Medicamentos: [['Familiar', 'Medicamento', 'Dosis', 'Horarios', 'Frecuencia', 'Inicio', 'Fin', 'Indicaciones', 'Necesita receta', 'Activo', 'Le quedan', 'Alcanza (días)'],
      ...S.medicamentos.map((m) => { const ex = existencia(m); return [nombreDe(m.perfilId), m.nombre, m.dosis, [...(m.horarios || [])].sort().join(', '), textoFrecuencia(m), fd(m.inicio), fd(m.fin), m.indicaciones, m.necesitaReceta ? 'Sí' : 'No', m.activo !== false ? 'Sí' : 'No', ex ? ex.restante : '', ex ? ex.dias : '']; })],
    Tomas: [['Día', 'Hora', 'Familiar', 'Medicamento', 'Registrada'], ...[...S.tomas].sort((a, b) => b.registrada - a.registrada).map((t) => [t.dia, t.hora, nombreDe(t.perfilId), medNom(t.medId), f(t.registrada)])],
    Mediciones: [['Fecha', 'Familiar', 'Tipo', 'Valor'], ...[...S.mediciones].sort((a, b) => b.fecha - a.fecha).map((m) => [f(m.fecha), nombreDe(m.perfilId), m.tipo, m.valor])],
    Vacunas: [['Familiar', 'Vacuna', 'Dosis', 'Aplicada', 'Siguiente', 'Lugar', 'Lote', 'Notas'], ...[...S.vacunas].sort((a, b) => b.fecha - a.fecha).map((v) => [nombreDe(v.perfilId), v.nombre, v.dosis, fd(v.fecha), fd(v.proxima), v.lugar, v.lote, v.notas])],
    Gastos: [['Fecha', 'Familiar', 'Concepto', 'Categoría', 'Monto', 'Reembolsable', 'Notas'], ...[...S.gastos].sort((a, b) => b.fecha - a.fecha).map((g) => [fd(g.fecha), nombreDe(g.perfilId), g.concepto, g.categoria, Number(g.monto || 0), g.reembolsable ? 'Sí' : 'No', g.notas])],
    'Médicos': [['Nombre', 'Especialidad', 'Teléfono', 'Dirección', 'Correo', 'Notas'], ...[...S.medicos].sort(porNombre).map((m) => [m.nombre, m.especialidad, m.telefono, m.direccion, m.correo, m.notas])]
  };
  let xmlTxt = '<?xml version="1.0" encoding="UTF-8"?>\n<?mso-application progid="Excel.Sheet"?>\n<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">'
    + '<DocumentProperties xmlns="urn:schemas-microsoft-com:office:office"><Author>Salud Familiar · Bonmen Systems</Author></DocumentProperties>'
    + '<Styles><Style ss:ID="t"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#0B5FA5" ss:Pattern="Solid"/></Style></Styles>';
  for (const [hoja, filas] of Object.entries(hojas)) {
    xmlTxt += `<Worksheet ss:Name="${x(hoja)}"><Table>`;
    filas.forEach((fila, i) => {
      xmlTxt += '<Row>' + fila.map((v) => {
        const st = i === 0 ? ' ss:StyleID="t"' : '';
        return typeof v === 'number' ? `<Cell${st}><Data ss:Type="Number">${v}</Data></Cell>` : `<Cell${st}><Data ss:Type="String">${x(v ?? '')}</Data></Cell>`;
      }).join('') + '</Row>';
    });
    xmlTxt += '</Table></Worksheet>';
  }
  xmlTxt += '</Workbook>';
  descargar(`SaludFamiliar_respaldo_${claveDia(Date.now())}.xls`, new Blob([xmlTxt], { type: 'application/vnd.ms-excel' }));
  aviso('Respaldo descargado');
}

// ---- Apariencia (tema y tamaño de letra de este equipo)
/** Tema «Por horario»: ¿la hora actual cae en el horario oscuro? (puede cruzar la medianoche) */
function esDeNoche() {
  const min = (h) => { const [a, b] = String(h).split(':').map(Number); return (a || 0) * 60 + (b || 0); };
  const d = new Date(), ahora = d.getHours() * 60 + d.getMinutes();
  const a = min(LS.get('temaDesde', '19:00')), b = min(LS.get('temaHasta', '07:00'));
  return a <= b ? ahora >= a && ahora < b : ahora >= a || ahora < b;
}
function aplicarApariencia() {
  let tema = LS.get('tema', 'auto');
  const letra = LS.get('letra', 1);
  if (tema === 'horario') tema = esDeNoche() ? 'oscuro' : 'claro';
  if (tema === 'auto') delete document.documentElement.dataset.tema; else document.documentElement.dataset.tema = tema;
  document.documentElement.style.fontSize = (16 * letra) + 'px';
}

aplicarApariencia();
setInterval(aplicarApariencia, 60000); // «Por horario» cambia solo

// ======================================================================= Eventos

let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; });

const ACC = {
  filtro: (el) => { S.filtro = el.dataset.id; pintarVista(); },
  filtroTipoDoc: (el) => { S.filtroTipoDoc = el.dataset.id; pintarVista(); },
  pestana: (el) => { S.pestanaCitas = +el.dataset.id; pintarVista(); },
  cita: (el) => formCita(el.dataset.id, el.dataset.perfil),
  completar: (el) => formCompletar(el.dataset.id),
  seguimiento: (el) => { const c = S.citas.find((x) => x.id === el.dataset.id); if (c) formCita('', '', c); },
  icsCita: (el) => { const c = S.citas.find((x) => x.id === el.dataset.id); if (c) icsCita(c); },
  waCita: (el) => { const c = S.citas.find((x) => x.id === el.dataset.id); if (c) waCita(c); },
  med: (el) => formMed(el.dataset.id, el.dataset.perfil),
  perfilEditar: (el) => formPerfil(el.dataset.id),
  medico: (el) => formMedico(el.dataset.id),
  medicion: (el) => formMedicion(el.dataset.perfil),
  borrarMedicion: async (el) => { if (await confirmar('¿Borrar medición?', 'Se borrará para toda la familia.')) D.borrar(S.fid, 'mediciones', el.dataset.id); },
  nuevoDoc: (el) => formDocumento(el.dataset.perfil),
  verDoc: (el) => verDocumento(el.dataset.id),
  proximas24: () => hojaProximas(),
  vacuna: (el) => formVacuna(el.dataset.id, el.dataset.perfil),
  quitarAut: async (el) => {
    if (await confirmar('Quitar autorización', `${el.dataset.id} ya no podrá crear familias. Si ya creó una, se sigue atendiendo hasta que pulses «Dejar de atender».`, 'Quitar')) {
      D.quitarAutorizacion(el.dataset.id).catch((e) => aviso(traducirError(e)));
    }
  },
  bloquearFam: (el) => D.bloquearFamilia(el.dataset.id, !!el.dataset.v).then(() => aviso(el.dataset.v ? 'Ya no se atiende esa familia' : 'Se vuelve a atender')).catch((e) => aviso(traducirError(e))),
  asistencia: (el) => {
    const c = S.citas.find((x) => x.id === el.dataset.id);
    if (!c) return;
    const v = asistenciaDe(c) === el.dataset.v ? '' : el.dataset.v;
    guardarReg('citas', c.id, { ...c, asistencia: v, asistenciaCita: v ? c.fecha : 0, asistenciaFecha: Date.now(), asistenciaPor: v ? 'Web' : '' });
  },
  receta: (el) => { const c = S.citas.find((x) => x.id === el.dataset.id), m = S.medicamentos.find((x) => x.id === el.dataset.med); if (c && m) hojaReceta(c, m, false); },
  surtir: (el) => { const c = S.citas.find((x) => x.id === el.dataset.id) || null, m = S.medicamentos.find((x) => x.id === el.dataset.med); if (m) hojaReceta(c, m, true); },
  aprobarCel: async (el) => {
    const d = S.dispositivos.find((x) => x.id === el.dataset.id); if (!d) return;
    const max = S.familia?.maxCelulares || 2;
    const ya = S.dispositivos.filter((x) => x.uid === d.uid && x.estado === 'aprobado' && x.id !== d.id).length;
    if (S.familia?.aprobarCelulares && ya >= max) { aviso(`Esa cuenta ya tiene ${ya} aprobado${ya === 1 ? '' : 's'} (máximo ${max}). Quita uno primero.`); return; }
    try { await D.aprobarCelular(S.fid, d.id); aviso('Celular aprobado'); } catch (e) { aviso(traducirError(e)); }
  },
  quitarCel: async (el) => {
    const d = S.dispositivos.find((x) => x.id === el.dataset.id); if (!d) return;
    const pend = d.estado !== 'aprobado';
    if (!(await confirmar(pend ? '¿Rechazar este celular?' : '¿Quitar este celular?', `${d.nombre} dejará de abrir la app.` +
      (S.familia?.aprobarCelulares ? ' Si vuelve a entrar, tendrá que esperar tu aprobación.' : ' Activa «Pedir mi aprobación» para que no pueda volver a entrar solo.')))) return;
    try { await D.quitarCelular(S.fid, d.id); aviso('Celular quitado'); } catch (e) { aviso(traducirError(e)); }
  },
  maxCelulares: async (el) => { try { await D.configurarCelulares(S.fid, true, +el.dataset.id); } catch (e) { aviso(traducirError(e)); } },
  gasto: (el) => formGasto(el.dataset.id, el.dataset.perfil),
  anioGastos: (el) => { S.anioGastos = +el.dataset.id; pintarVista(); },
  resumenPdf: (el) => { const p = perfil(el.dataset.id); if (p) imprimirHtml(resumenHtml(p)); },
  emergencia: (el) => { const p = perfil(el.dataset.id); if (p) hojaEmergencia(p); },
  verFotoMed: (el) => verDocumento(el.dataset.id),
  exportarExcel: () => exportarExcel(),
  retrasoOtros: (el) => { LS.set('retrasoOtros', +el.dataset.id); pintarVista(); },
  tema: (el) => { LS.set('tema', el.dataset.id); aplicarApariencia(); pintarVista(); },
  letra: (el) => { LS.set('letra', +el.dataset.id); aplicarApariencia(); pintarVista(); },
  quitarAdmin: async (el) => {
    const f = S.familia; if (!f) return;
    const { nombre, correo } = infoCuenta(f, el.dataset.uid);
    if (!(await confirmar('¿Quitar administrador?', `${nombre || correo || 'Esta cuenta'} dejará de ver a toda la familia. Después lígala a su familiar para que vea solo lo suyo.`, 'Quitar'))) return;
    try { await D.quitarAdmin(S.fid, el.dataset.uid); aviso('Ya no es administrador'); } catch (e) { aviso(traducirError(e)); }
  },
  sacarCuenta: async (el) => {
    const f = S.familia; if (!f) return;
    const uid = el.dataset.uid;
    const { nombre, correo, perfilesDe } = infoCuenta(f, uid);
    if (!(await confirmar('¿Sacar del grupo?', `${nombre || correo || 'Esta cuenta'} ya no podrá ver nada del grupo. Solo podrá volver con un código personal.`, 'Sacar'))) return;
    try {
      await D.sacarDelGrupo(S.fid, uid, perfilesDe.map((p) => p.id));
      for (const d of S.dispositivos.filter((x) => x.uid === uid)) D.quitarCelular(S.fid, d.id).catch(() => {});
      aviso('Cuenta sacada del grupo');
    } catch (e) { aviso(traducirError(e)); }
  },
  ligarCuenta: (el) => {
    const f = S.familia; if (!f) return;
    const uid = el.dataset.uid;
    const { nombre, correo } = infoCuenta(f, uid);
    const opciones = [...S.perfiles].sort(porNombre).filter((p) => !(p.cuentas || []).includes(uid));
    abrirHoja('Ligar a un familiar', `<p>¿A qué familiar corresponde <b>${esc(nombre || correo || 'esta cuenta')}</b>? ${(f.admins || [f.creador]).includes(uid) ? 'Como es administrador, seguirá viendo a toda la familia; solo queda anotado que esa ficha es suya.' : 'Verá solo la información de ese familiar.'}</p>
      ${opciones.map((p) => `<button class="btn" style="width:100%;margin-top:.4rem" data-perfil="${esc(p.id)}">${esc(p.nombre)}${p.parentesco ? ` (${esc(p.parentesco)})` : ''}</button>`).join('') || '<div class="vacio">Ya está ligada a todos.</div>'}`,
    (h) => h.querySelectorAll('[data-perfil]').forEach((b) => b.onclick = async () => {
      try { await D.ligarCuenta(S.fid, b.dataset.perfil, uid, correo); await cerrarHoja(); aviso('Cuenta ligada'); } catch (e) { aviso(traducirError(e)); }
    }));
  },
  invitarPerfil: async (el) => {
    const p = perfil(el.dataset.id); if (!p) return;
    let codigo = p.codigo;
    try { if (!codigo) codigo = await D.codigoPerfil(S.fid, p.id, ''); } catch (e) { aviso(traducirError(e)); return; }
    compartirTexto(`Hola ${p.nombre.split(' ')[0]}, te invito a Salud Familiar para llevar tus citas y medicamentos (solo tú y el administrador verán tu información).\n1) Abre: ${location.origin + location.pathname}\n2) Crea tu cuenta\n3) Elige «Unirme con un código» y escribe: ${codigo}`);
  },
  nuevoCodigo: async (el) => {
    const p = perfil(el.dataset.id); if (!p) return;
    if (!(await confirmar('¿Cambiar código?', 'El código anterior dejará de servir para nuevas cuentas. Las cuentas ya ligadas siguen igual.', 'Cambiar'))) return;
    try { await D.codigoPerfil(S.fid, p.id, p.codigo || ''); aviso('Código nuevo generado'); } catch (e) { aviso(traducirError(e)); }
  },
  quitarCuenta: async (el) => {
    const p = perfil(el.dataset.id); if (!p) return;
    const mail = p.cuentasInfo?.[el.dataset.uid] || 'esta cuenta';
    if (await confirmar('¿Quitar acceso?', `${mail} dejará de ver la información de ${p.nombre}.`, 'Quitar')) { D.quitarCuenta(S.fid, p.id, el.dataset.uid); aviso('Acceso quitado'); }
  },
  permisoNotif: async () => {
    if (!('Notification' in window)) { aviso('Este navegador no permite notificaciones'); return; }
    const r = await Notification.requestPermission(); pintarVista();
    aviso(r === 'granted' ? 'Notificaciones activadas' : 'No se concedió el permiso');
  },
  probarNotif: async () => { if (!(await notificar('Prueba de aviso', 'Así verás los avisos de citas y medicamentos.', 'prueba'))) aviso('Primero activa las notificaciones'); },
  instalar: async () => { if (installPrompt) { installPrompt.prompt(); installPrompt = null; pintarVista(); } },
  salirFamilia: async () => {
    if (S.familia?.creador === S.usuario?.uid) { aviso('Creaste este grupo: no puedes salirte de él'); return; }
    if (!(await confirmar('¿Salir del grupo?', 'Este equipo dejará de ver la información. Podrás volver a entrar con el código.', 'Salir'))) return;
    try { await D.salirFamilia(S.usuario.uid, S.fid); activarFamilia(null); location.hash = ''; pintar(); } catch (e) { aviso(traducirError(e)); }
  },
  cerrarSesion: async () => { activarFamilia(null); location.hash = ''; await D.salir(); }
};

document.addEventListener('click', (e) => {
  if (e.target.closest('#fab')) return;
  if (e.target.closest('[data-atras]')) { history.length > 1 ? history.back() : ir('inicio'); return; }
  const el = e.target.closest('[data-acc], [data-ir]');
  if (!el) return;
  const enlace = e.target.closest('a');
  if (enlace && enlace !== el && el.contains(enlace)) return;
  const control = e.target.closest('input, select, textarea, label');
  if (control && control !== el && el.contains(control)) return;
  if (el.dataset.acc) { ACC[el.dataset.acc]?.(el, e); return; }
  e.preventDefault();
  const [v, p] = el.dataset.ir.split('/');
  ir(v, p && decodeURIComponent(p));
});

// Autorizar un correo para crear familia (panel de Bonmen Systems)
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'fAut') return;
  e.preventDefault();
  const c = $('#autCorreo').value.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c)) { aviso('Escribe un correo válido'); return; }
  D.autorizarCorreo(c).then(() => aviso(`${c} ya puede crear su familia`)).catch((er) => aviso(traducirError(er)));
});

document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-cambio]'); if (!el) return;
  const t = el.dataset.cambio;
  if (t === 'toma') {
    const m = S.medicamentos.find((x) => x.id === el.dataset.id); if (!m) return;
    const dia = claveDia(Date.now()), id = idToma(m.id, dia, el.dataset.h);
    if (el.checked) guardarReg('tomas', id, { medId: m.id, perfilId: m.perfilId, dia, hora: el.dataset.h, registrada: Date.now() });
    else D.borrar(S.fid, 'tomas', id);
  } else if (t === 'checkCita') {
    const c = S.citas.find((x) => x.id === el.dataset.id); if (!c) return;
    const lista = (c.checklist || []).map((x, i) => i === +el.dataset.i ? { ...x, hecho: el.checked } : x);
    guardarReg('citas', c.id, { ...c, checklist: lista });
  } else if (t === 'recetaEn') {
    const m = S.medicamentos.find((x) => x.id === el.dataset.id);
    if (m && el.value) { guardarReg('medicamentos', m.id, { ...m, recetaEn: el.value }); aviso(`${m.nombre}: se pide en ${el.value}`); }
  } else if (t === 'aprobarCelulares') {
    D.configurarCelulares(S.fid, el.checked, S.familia?.maxCelulares || 2).catch((e) => aviso(traducirError(e)));
  } else if (t === 'restaurar') {
    const f = el.files[0]; el.value = '';
    if (f) restaurarRespaldo(f);
  } else if (t === 'temaHora') {
    if (el.value) { LS.set(el.dataset.id, el.value); aplicarApariencia(); pintarVista(); }
  } else if (t === 'verInactivos') {
    S.verInactivos = el.checked; pintarVista();
  } else if (t === 'perfilAviso') {
    const f = new Set(LS.get('perfilesAvisos', []));
    el.checked ? f.add(el.dataset.id) : f.delete(el.dataset.id);
    LS.set('perfilesAvisos', [...f]);
  }
});

let buscarTimer;
document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-input]'); if (!el) return;
  S[el.dataset.input] = el.value;
  clearTimeout(buscarTimer); buscarTimer = setTimeout(pintarVista, 250);
});

$('#raiz').addEventListener('click', (e) => {
  const fab = e.target.closest('#fab');
  if (fab) {
    const a = fab.dataset.fab;
    if (a === 'cita') formCita('', S.vista === 'perfil' ? S.param : '');
    else if (a === 'med') formMed('', '');
    else if (a === 'perfilEditar') formPerfil('');
    else if (a === 'medico') formMedico('');
    else if (a === 'nuevoDoc') formDocumento('');
    else if (a === 'vacuna') formVacuna('', '');
    else if (a === 'gasto') formGasto('', '');
  }
}, true);

window.addEventListener('focus', revisarAvisos);
iniciar();
