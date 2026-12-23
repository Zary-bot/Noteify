-- =============================================================================
-- Noteify 2.3 — Security RLS Hardening (M-4)
-- Ensures foreign-key references (activity_tags.tag_id and activities.category_id)
-- are owned by auth.uid() in addition to the parent activity.
-- =============================================================================

drop policy if exists "Users manage own activity_tags" on public.activity_tags;
create policy "Users manage own activity_tags"
  on public.activity_tags for all
  using (
    exists (
      select 1 from public.activities a
      where a.id = activity_tags.activity_id and a.user_id = auth.uid()
    )
    and exists (
      select 1 from public.tags t
      where t.id = activity_tags.tag_id and t.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.activities a
      where a.id = activity_tags.activity_id and a.user_id = auth.uid()
    )
    and exists (
      select 1 from public.tags t
      where t.id = activity_tags.tag_id and t.user_id = auth.uid()
    )
  );

drop policy if exists "Users manage own activities" on public.activities;
create policy "Users manage own activities"
  on public.activities for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = activities.category_id and c.user_id = auth.uid()
      )
    )
  );
