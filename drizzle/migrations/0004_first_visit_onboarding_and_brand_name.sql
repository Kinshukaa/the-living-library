CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (
    NEW.id,
    COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      split_part(NEW.email, '@', 1)
    )
  );
  RETURN NEW;
END;
$$;

ALTER TABLE public.profiles
  ALTER COLUMN library_name SET DEFAULT 'BookScape';

UPDATE public.profiles
SET library_name = 'BookScape'
WHERE library_name = 'Bookscape';

UPDATE public.profiles AS profile
SET onboarded = true
WHERE profile.onboarded = false
  AND EXISTS (
    SELECT 1
    FROM public.items AS item
    WHERE item.user_id = profile.id
  );