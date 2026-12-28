-- A new item whose answer was lost is sent again by the admin. Without this, the second send made a second item, on sale
-- and in the prize draw next to the first.
create unique index nw_items_name_key on public.nw_items (lower(btrim(name)));
