drop policy if exists chat_rooms_owner_update on public.chat_rooms;
create policy chat_rooms_owner_update on public.chat_rooms
for update to authenticated
using (public.footballino_is_admin() or (created_by=(select auth.uid()) and room_type='dm'))
with check (public.footballino_is_admin() or (created_by=(select auth.uid()) and room_type='dm'));