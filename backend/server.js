require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { sequelize } = require('./src/config/database');
require('./src/models/index');

require('./src/controllers/insumosController');
require('./src/controllers/productosController');
require('./src/controllers/facturacionController');
require('./src/controllers/empleadosController');
require('./src/controllers/nominaController');
require('./src/controllers/comprasController');
require('./src/controllers/cajaController');
require('./src/controllers/proveedoresController');
require('./src/controllers/clientesController');
require('./src/controllers/authController');
require('./src/controllers/usuariosController');
require('./src/controllers/reportesController');

const facturacionRoutes = require('./src/routes/facturacion');
const inventarioRoutes = require('./src/routes/inventario');
const errorHandler = require('./src/middlewares/errorHandler');
const nominaRoutes = require('./src/routes/nomina');
const comprasRoutes = require('./src/routes/compras');
const cajaRoutes = require('./src/routes/caja');
const clientesRoutes = require('./src/routes/clientes');
const authRoutes = require('./src/routes/auth');
const usuariosRoutes = require('./src/routes/usuarios');
const reportesRoutes = require('./src/routes/reportes');
const { autenticar } = require('./src/middlewares/auth');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Verificación rápida de que la API responde
app.get('/api/health', (req, res) => res.json({ estado: 'ok' }));

// Rutas públicas
app.use('/api/auth', authRoutes);

// Todo lo demás requiere sesión iniciada (token JWT)
app.use('/api', autenticar);

app.use('/api/facturacion', facturacionRoutes);
app.use('/api/inventario', inventarioRoutes);
app.use('/api/nomina', nominaRoutes);
app.use('/api/compras', comprasRoutes);
app.use('/api/caja', cajaRoutes);
app.use('/api/clientes', clientesRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/reportes', reportesRoutes);

// Rutas no existentes -> 404 en JSON (en lugar del HTML por defecto de Express)
app.use((req, res) => res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.originalUrl}` }));

app.use(errorHandler);

const c = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  magenta: '\x1b[35m',
  gray: '\x1b[90m',
  bgGreen: '\x1b[42m',
  bgCyan: '\x1b[46m',
};

const banner = `
${c.magenta}${c.bold}
   ██████╗ ██████╗ ███████╗███████╗███████╗ ██████╗██╗     ██╗ ██████╗██╗  ██╗
  ██╔════╝██╔═══██╗██╔════╝██╔════╝██╔════╝██╔════╝██║     ██║██╔════╝██║ ██╔╝
  ██║     ██║   ██║█████╗  █████╗  █████╗  ██║     ██║     ██║██║     █████╔╝ 
  ██║     ██║   ██║██╔══╝  ██╔══╝  ██╔══╝  ██║     ██║     ██║██║     ██╔═██╗ 
  ╚██████╗╚██████╔╝██║     ██║     ███████╗╚██████╗███████╗██║╚██████╗██║  ██╗
   ╚═════╝ ╚═════╝ ╚═╝     ╚═╝     ╚══════╝ ╚═════╝╚══════╝╚═╝ ╚═════╝╚═╝  ╚═╝
${c.reset}${c.gray}                     Sistema de Gestión para Restaurante${c.reset}
`;

const iniciarServidor = async () => {
  try {
    console.log('');
    console.log(`${c.cyan}${c.bold}┌─────────────────────────────────────────────────────┐${c.reset}`);
    console.log(`${c.cyan}${c.bold}│${c.reset}  ${c.yellow}⚙️  Iniciando CoffeClick Backend...${c.reset}                ${c.cyan}${c.bold}│${c.reset}`);
    console.log(`${c.cyan}${c.bold}└─────────────────────────────────────────────────────┘${c.reset}`);
    console.log('');

    if (!process.env.JWT_SECRET) throw new Error('Falta JWT_SECRET en el archivo .env (ver .env.example)');

    process.stdout.write(`${c.gray}  🔌 Conectando a PostgreSQL...${c.reset}`);
    await sequelize.authenticate();
    console.log(`\r${c.green}  ✅ PostgreSQL conectado${c.reset}                    `);

    process.stdout.write(`${c.gray}  🗄️  Verificando tablas...${c.reset}`);
    await sequelize.sync();
    console.log(`\r${c.green}  ✅ Tablas verificadas${c.reset}                    `);

    app.listen(PORT, () => {
      console.log('');
      console.log(banner);
      console.log(`${c.green}${c.bold}  ┌─────────────────────────────────────────────────────┐${c.reset}`);
      console.log(`${c.green}${c.bold}  │${c.reset}  ${c.green}${c.bold}✅ SERVIDOR INICIADO CORRECTAMENTE${c.reset}                 ${c.green}${c.bold}│${c.reset}`);
      console.log(`${c.green}${c.bold}  └─────────────────────────────────────────────────────┘${c.reset}`);
      console.log('');
      console.log(`${c.bold}  📍 Información del servidor${c.reset}`);
      console.log(`${c.gray}  ─────────────────────────────────────────────────────${c.reset}`);
      console.log(`  ${c.cyan}🚀 Servidor:${c.reset}    ${c.bold}http://localhost:${PORT}${c.reset}`);
      console.log(`  ${c.cyan}🗄️  Base:${c.reset}        ${c.bold}${process.env.DB_NAME}${c.reset}`);
      console.log(`  ${c.cyan}🐳 Host:${c.reset}        ${c.bold}${process.env.DB_HOST}:${process.env.DB_PORT}${c.reset}`);
      console.log(`  ${c.cyan}🌍 Entorno:${c.reset}     ${c.bold}${process.env.NODE_ENV || 'development'}${c.reset}`);
      console.log(`${c.gray}  ─────────────────────────────────────────────────────${c.reset}`);
      console.log('');
      console.log(`${c.bold}  📚 Rutas disponibles${c.reset}`);
      console.log(`${c.gray}  ─────────────────────────────────────────────────────${c.reset}`);
      console.log(`  ${c.yellow}GET${c.reset}    ${c.cyan}/api/facturacion${c.reset}`);
      console.log(`  ${c.yellow}GET${c.reset}    ${c.cyan}/api/inventario${c.reset}`);
      console.log(`  ${c.yellow}GET${c.reset}    ${c.cyan}/api/nomina${c.reset}`);
      console.log(`  ${c.yellow}GET${c.reset}    ${c.cyan}/api/compras${c.reset}`);
      console.log(`  ${c.yellow}GET${c.reset}    ${c.cyan}/api/caja${c.reset}`);
      console.log(`  ${c.yellow}GET${c.reset}    ${c.cyan}/api/clientes${c.reset}`);
      console.log(`  ${c.yellow}GET${c.reset}    ${c.cyan}/api/reportes${c.reset}      ${c.gray}(propietario / administrador)${c.reset}`);
      console.log(`  ${c.yellow}GET${c.reset}    ${c.cyan}/api/usuarios${c.reset}      ${c.gray}(administrador)${c.reset}`);
      console.log(`  ${c.yellow}POST${c.reset}   ${c.cyan}/api/auth/login${c.reset}    ${c.gray}(pública; las demás requieren token)${c.reset}`);
      console.log(`${c.gray}  ─────────────────────────────────────────────────────${c.reset}`);
      console.log('');
      console.log(`  ${c.gray}Presiona ${c.bold}Ctrl + C${c.reset}${c.gray} para detener el servidor${c.reset}`);
      console.log('');
    });
  } catch (error) {
    console.log('');
    console.log(`${c.bold}\x1b[41m  ❌ ERROR AL INICIAR EL SERVIDOR  ${c.reset}`);
    console.log('');
    console.log(`${c.gray}  Detalle del error:${c.reset}`);
    console.log(`  ${c.yellow}${error.message}${c.reset}`);
    console.log('');
    process.exit(1);
  }
};

iniciarServidor();