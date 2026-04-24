USE jelou_db;

INSERT IGNORE
INTO customers
(id, name, email, phone) VALUES
(1, 'ACME Corp',           'ops@acme.com',              '+1-555-0100'),
(2, 'Globex Industries',   'orders@globex.com',         '+1-555-0200'),
(3, 'Initech LLC',         'purchasing@initech.com',    '+1-555-0300');

INSERT IGNORE
INTO products
(id, sku, name, price_cents, stock) VALUES
(1, 'WIDGET-A',  'Widget Type A',        129900, 100),
(2, 'WIDGET-B',  'Widget Type B',         89900,  50),
(3, 'GADGET-X',  'Gadget X Pro',         249900,  25),
(4, 'PART-001',  'Replacement Part 001',  19900, 200),
(5, 'PART-002',  'Replacement Part 002',  29900, 150);

INSERT IGNORE
INTO orders
(id, customer_id, status, total_cents) VALUES
(1, 1, 'CONFIRMED', 389700);

INSERT IGNORE
INTO order_items
(order_id, product_id, qty, unit_price_cents, subtotal_cents) VALUES
(1, 1, 3, 129900, 389700);
