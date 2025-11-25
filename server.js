const express = require('express');
const fs = require('fs');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname)));

const ORDERS_FILE = path.join(__dirname, 'orders.json');

app.post('/api/checkout', (req, res) => {
  const order = req.body;
  if (!order || !order.items) return res.status(400).json({ success: false, error: 'Pedido inválido' });

  // Leer orders.json, añadir pedido y guardar
  let orders = [];
  try {
    if (fs.existsSync(ORDERS_FILE)) {
      orders = JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8')) || [];
    }
  } catch (e) {
    console.error('Error leyendo orders.json', e);
  }

  orders.push(order);

  try {
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2));
  } catch (e) {
    console.error('Error escribiendo orders.json', e);
    return res.status(500).json({ success: false, error: 'No se pudo guardar el pedido' });
  }

  console.log('Nuevo pedido recibido:', order);
  res.json({ success: true, message: 'Pedido recibido (simulado).' });
});

app.listen(PORT, () => {
  console.log(`Servidor de prueba escuchando en http://localhost:${PORT}`);
});
