-- Normalize promotion/relegation slots across the expanding 1-2-4-8-16 pyramid.
-- Top tier has no promotion; bottom tier has no relegation.
update public.league_divisions
set promotion_slots = case when tier=1 then 0 else 2 end,
    relegation_slots = case
      when tier = (select max(tier) from public.league_divisions where is_active) then 0
      else 4
    end
where is_active;
