insert into storage.buckets (id, name, public)
values ('reference-assets', 'reference-assets', true)
on conflict (id) do update set public = true;

create policy "Public reference asset reads"
on storage.objects for select
using (bucket_id = 'reference-assets');

create policy "Public reference asset uploads"
on storage.objects for insert
with check (bucket_id = 'reference-assets');
