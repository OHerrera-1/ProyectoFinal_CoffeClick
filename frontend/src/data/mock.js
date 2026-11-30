export const IVA_RATE = 0.13;

export const CLIENTES_MOCK = [
  { id_cliente: 1, nombre: 'Consumidor Final', nit_dui: '00000000-0', nrc: '' },
  { id_cliente: 2, nombre: 'Inversiones Cuscatlán S.A. de C.V.', nit_dui: '0614-290518-102-4', nrc: '248910-3' },
  { id_cliente: 3, nombre: 'María José Hernández', nit_dui: '05482910-4', nrc: '' },
];

export const CATALOGO_PRODUCTOS = [
  // 12 Productos Elaborados (con receta)
  { id_producto: 1, nombre: 'Espresso Doble', tipo: 'Elaborado', categoria: 'Espresso Bar', precio_unitario: 2.50, vendidos_hoy: 19 },
  { id_producto: 2, nombre: 'Americano de Altura', tipo: 'Elaborado', categoria: 'Espresso Bar', precio_unitario: 2.75, vendidos_hoy: 24 },
  { id_producto: 3, nombre: 'Latte Grande 16oz', tipo: 'Elaborado', categoria: 'Espresso Bar', precio_unitario: 3.75, vendidos_hoy: 31 },
  { id_producto: 4, nombre: 'Caramel Gold Latte', tipo: 'Elaborado', categoria: 'Espresso Bar', precio_unitario: 4.00, vendidos_hoy: 28 },
  { id_producto: 5, nombre: 'Cappuccino Artesanal', tipo: 'Elaborado', categoria: 'Espresso Bar', precio_unitario: 3.50, vendidos_hoy: 21 },
  { id_producto: 6, nombre: 'Flat White Pacamara', tipo: 'Elaborado', categoria: 'Especialidad', precio_unitario: 3.60, vendidos_hoy: 22 },
  { id_producto: 7, nombre: 'Mocha Cacao Orgánico', tipo: 'Elaborado', categoria: 'Especialidad', precio_unitario: 4.15, vendidos_hoy: 15 },
  { id_producto: 8, nombre: 'Cold Brew Botánico', tipo: 'Elaborado', categoria: 'Filtrados Fríos', precio_unitario: 4.10, vendidos_hoy: 19 },
  { id_producto: 9, nombre: 'V60 Origen Apaneca', tipo: 'Elaborado', categoria: 'Métodos', precio_unitario: 3.90, vendidos_hoy: 12 },
  { id_producto: 10, nombre: 'Matcha Latte Cremoso', tipo: 'Elaborado', categoria: 'Tés', precio_unitario: 4.25, vendidos_hoy: 14 },
  { id_producto: 11, nombre: 'Croissant de Almendras', tipo: 'Elaborado', categoria: 'Panadería', precio_unitario: 3.25, vendidos_hoy: 17 },
  { id_producto: 12, nombre: 'Panini Caprese Artesanal', tipo: 'Elaborado', categoria: 'Salados', precio_unitario: 5.50, vendidos_hoy: 16 },
  // Productos Empacados (Reventa)
  { id_producto: 13, nombre: 'Bolsa Café Molido 340g', tipo: 'Reventa', categoria: 'Empacados', precio_unitario: 9.50, stock_reventa: 18, vendidos_hoy: 6 },
  { id_producto: 14, nombre: 'Agua Mineral Botella 500ml', tipo: 'Reventa', categoria: 'Empacados', precio_unitario: 1.50, stock_reventa: 35, vendidos_hoy: 14 },
  { id_producto: 15, nombre: 'Galletas Chocochips Empaque', tipo: 'Reventa', categoria: 'Empacados', precio_unitario: 2.25, stock_reventa: 22, vendidos_hoy: 11 },
];

export const PRODUCTOS_ESTRELLA = CATALOGO_PRODUCTOS.slice(0, 4).map((p) => ({
  ...p,
  descripcion: 'Preparado al momento con granos seleccionados de altura de El Salvador.',
}));

export const INSUMOS_INICIALES = [
  { id_insumo: 1, nombre: 'Café en Grano Especialidad', categoria: 'Café', stock_actual: 18000, stock_minimo: 5000, unidad_medida: 'g' },
  { id_insumo: 2, nombre: 'Leche Entera Fresca', categoria: 'Lácteos', stock_actual: 12000, stock_minimo: 15000, unidad_medida: 'ml' },
  { id_insumo: 3, nombre: 'Vasos 16oz + Tapadera + Viñeta', categoria: 'Empaques', stock_actual: 140, stock_minimo: 200, unidad_medida: 'unidades' },
  { id_insumo: 4, nombre: 'Sirope Caramel Gold', categoria: 'Endulzantes', stock_actual: 9, stock_minimo: 4, unidad_medida: 'botellas' },
  { id_insumo: 5, nombre: 'Cacao Orgánico en Polvo', categoria: 'Insumos', stock_actual: 5000, stock_minimo: 2000, unidad_medida: 'g' },
];

export const PROVEEDORES_MOCK = [
  { id_proveedor: 1, nombre: 'Beneficio Santa Ana S.A.', nit: '0210-140895-101-2', contacto: '2440-1122' },
  { id_proveedor: 2, nombre: 'Lácteos La Salud El Salvador', nit: '0614-031102-104-8', contacto: '2250-8899' },
  { id_proveedor: 3, nombre: 'Empaques EcoSV', nit: '0614-190715-109-1', contacto: '2278-4410' },
];

export const COMPRAS_INICIALES = [
  { id_compra: 1, numero_factura: 'CCF-8841', proveedor: 'Beneficio Santa Ana S.A.', insumo: 'Café en Grano Especialidad', cantidad: 5000, total: 95.00, estado_pago: 'Pendiente (CxP)' },
  { id_compra: 2, numero_factura: 'CCF-3019', proveedor: 'Lácteos La Salud El Salvador', insumo: 'Leche Entera Fresca', cantidad: 10000, total: 24.50, estado_pago: 'Pagada' },
];

export const EMPLEADOS_INICIALES = [
  { id_empleado: 1, nombre: 'Carlos Mendoza', cargo: 'Gerente de Sucursal', salario_mensual: 950.00 },
  { id_empleado: 2, nombre: 'Valeria Ramírez', cargo: 'Barista Principal', salario_mensual: 480.00 },
  { id_empleado: 3, nombre: 'Diego Morales', cargo: 'Cajero POS', salario_mensual: 420.00 },
];

export const KPIS_DIA = [
  { id: 'ventas', label: 'Ventas del día (IVA 13%)', value: '$486.50', trend: '+14% vs ayer' },
  { id: 'facturas', label: 'Facturas emitidas', value: '64', trend: 'FCF y CCF activos' },
  { id: 'estrella', label: 'Bebida más pedida', value: 'Latte Grande', trend: '31 tazas hoy' },
  { id: 'alertas', label: 'Insumos stock bajo', value: '2', trend: 'Requieren reposición' },
];