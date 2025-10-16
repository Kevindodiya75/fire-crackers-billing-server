-- Truncate items table before inserting demo data
TRUNCATE TABLE items RESTART IDENTITY CASCADE;

INSERT INTO items (code, name, price, unit, status, notes, created_by)
VALUES
  ('1', 'Sparklers Small', 10.00, 'box', 'active', 'Popular with kids', 1),
  ('2', 'Sparklers Large', 20.00, 'box', 'active', '', 1),
  ('3', 'Flowerpot Mini', 15.00, 'box', 'active', '', 1),
  ('4', 'Flowerpot Big', 30.00, 'box', 'active', '', 1),
  ('5', 'Chakri', 25.00, 'box', 'active', '', 1),
  ('6', 'Rocket Single', 12.00, 'piece', 'active', '', 1),
  ('7', 'Rocket Pack', 100.00, 'pack', 'active', '', 1),
  ('8', 'Ground Spinner', 18.00, 'box', 'active', '', 1),
  ('9', 'Pencil', 8.00, 'box', 'active', '', 1),
  ('10', 'Anar', 40.00, 'piece', 'active', '', 1),
  ('11', 'Bomb Small', 15.00, 'box', 'active', '', 1),
  ('12', 'Bomb Big', 35.00, 'box', 'active', '', 1),  
  ('13', 'Twinkling Star', 22.00, 'box', 'active', '', 1),
  ('14', 'Color Matches', 5.00, 'box', 'active', '', 1),
  ('15', 'Whistling Rocket', 28.00, 'piece', 'active', '', 1);
