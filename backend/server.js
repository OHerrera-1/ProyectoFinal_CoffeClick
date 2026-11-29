require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { sequelize } = require('./src/config/database'); 
require('./src/models/index');

const facturacionRoutes = require('./src/routes/facturacion');
const inventarioRoutes = require('./src/routes/inventario');
const errorHandler = require('./src/middlewares/errorHandler');
const nominaRoutes = require('./src/routes/nomina');
const comprasRoutes = require('./src/routes/compras');
const cajaRoutes = require('./src/routes/caja');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use('/api/facturacion', facturacionRoutes);
app.use('/api/inventario', inventarioRoutes);
app.use('/api/nomina', nominaRoutes); 
app.use('/api/compras', comprasRoutes);
app.use('/api/caja', cajaRoutes);

app.use(errorHandler);
const iniciarServidor = async () =>{

  try {
    await sequelize.authenticate();
    await sequelize.sync({alter: false});
    app.listen(PORT, () => {
      console.log('Servidor iniciado en puerto ${PORT}');
  });
} catch(error) {
    console.error('Error de conexion con la base de datos:', error);
    process.exit; 
  };
};

iniciarServidor();