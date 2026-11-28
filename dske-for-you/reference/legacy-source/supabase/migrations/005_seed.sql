-- 005_seed.sql — prices exactly as defined by the owner (editable later by admin/owner)
insert into app_settings (key, value) values
  ('billing_increment_minutes', '15'),
  ('wifi_tolerance_minutes', '10'),
  ('cancel_alert_threshold', '3');

insert into spaces (code, name, kind) values
  ('floor1',      'الدور الأول — منطقة عامة', 'floor'),
  ('floor2',      'الدور الثاني — بزنس',     'floor'),
  ('room_small',  'غرفة خاصة صغيرة',        'room'),
  ('room_medium', 'غرفة خاصة متوسطة',       'room'),
  ('room_large',  'غرفة خاصة كبيرة',        'room'),
  ('classroom',   'كلاس روم — الدور الثاني', 'classroom');

insert into pricing_rules (space_code, customer_type, hourly_rate, day_cap) values
  ('floor1', 'student',     15,  60),
  ('floor1', 'non_student', 20,  80),
  ('floor2', 'student',     20, 100),
  ('floor2', 'non_student', 25, null),
  ('room_small',  null, 100, null),
  ('room_medium', null, 120, null),
  ('room_large',  null, 180, null);
