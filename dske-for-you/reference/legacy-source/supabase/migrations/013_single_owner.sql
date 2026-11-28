-- Exactly ONE hidden owner. Staff (shift) and admins are unlimited.
create unique index if not exists owner_identity_single on owner_identity ((true));
