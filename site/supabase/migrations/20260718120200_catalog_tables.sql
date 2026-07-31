-- 003: catalog tables, indexes, type integrity

CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL,
  name text NOT NULL,
  listing_type public.listing_type NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT categories_slug_unique UNIQUE (slug)
);

CREATE TABLE IF NOT EXISTS public.brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT brands_slug_unique UNIQUE (slug)
);

CREATE TABLE IF NOT EXISTS public.listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_type public.listing_type NOT NULL,
  title text NOT NULL,
  slug text NOT NULL,
  description text NOT NULL DEFAULT '',
  price_cents bigint NULL,
  city text NOT NULL DEFAULT '',
  state char(2) NOT NULL DEFAULT 'PI',
  publication_status public.publication_status NOT NULL DEFAULT 'draft',
  commercial_status public.commercial_status NOT NULL DEFAULT 'available',
  is_featured boolean NOT NULL DEFAULT false,
  category_id uuid NULL REFERENCES public.categories (id) ON DELETE SET NULL,
  created_by uuid NULL REFERENCES public.profiles (id) ON DELETE SET NULL,
  published_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT listings_slug_unique UNIQUE (slug),
  CONSTRAINT listings_price_non_negative CHECK (price_cents IS NULL OR price_cents >= 0)
);

CREATE TABLE IF NOT EXISTS public.machine_details (
  listing_id uuid PRIMARY KEY REFERENCES public.listings (id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands (id) ON DELETE RESTRICT,
  model text NOT NULL DEFAULT '',
  year integer NOT NULL,
  usage_hours integer NULL,
  power_hp integer NULL,
  traction public.machine_traction NOT NULL DEFAULT 'unknown',
  condition public.machine_condition NOT NULL DEFAULT 'used',
  extra_specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT machine_details_year_check CHECK (year >= 1950 AND year <= 2100),
  CONSTRAINT machine_details_usage_hours_check CHECK (usage_hours IS NULL OR usage_hours >= 0),
  CONSTRAINT machine_details_power_hp_check CHECK (power_hp IS NULL OR power_hp > 0)
);

CREATE TABLE IF NOT EXISTS public.rural_property_details (
  listing_id uuid PRIMARY KEY REFERENCES public.listings (id) ON DELETE CASCADE,
  property_type public.rural_property_type NOT NULL DEFAULT 'farm',
  area_hectares numeric(12, 2) NOT NULL,
  has_water boolean NOT NULL DEFAULT false,
  has_energy boolean NOT NULL DEFAULT false,
  improvements text NOT NULL DEFAULT '',
  distance_to_city_km integer NULL,
  region_label text NULL,
  extra_features jsonb NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT rural_area_positive CHECK (area_hectares > 0),
  CONSTRAINT rural_distance_check CHECK (distance_to_city_km IS NULL OR distance_to_city_km >= 0)
);

CREATE TABLE IF NOT EXISTS public.listing_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings (id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  is_cover boolean NOT NULL DEFAULT false,
  alt_text text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT listing_photos_position_unique UNIQUE (listing_id, position),
  CONSTRAINT listing_photos_position_non_negative CHECK (position >= 0),
  CONSTRAINT listing_photos_storage_path_unique UNIQUE (storage_path)
);

-- At most one cover photo per listing
CREATE UNIQUE INDEX IF NOT EXISTS listing_photos_one_cover_per_listing
  ON public.listing_photos (listing_id)
  WHERE is_cover = true;

-- updated_at triggers
DROP TRIGGER IF EXISTS trg_categories_updated_at ON public.categories;
CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_brands_updated_at ON public.brands;
CREATE TRIGGER trg_brands_updated_at
  BEFORE UPDATE ON public.brands
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_listings_updated_at ON public.listings;
CREATE TRIGGER trg_listings_updated_at
  BEFORE UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Indexes for filters / SEO / ordering
CREATE INDEX IF NOT EXISTS idx_listings_publication_type_commercial
  ON public.listings (publication_status, listing_type, commercial_status);

CREATE INDEX IF NOT EXISTS idx_listings_featured_published
  ON public.listings (is_featured)
  WHERE publication_status = 'published';

CREATE INDEX IF NOT EXISTS idx_listings_city
  ON public.listings (city);

CREATE INDEX IF NOT EXISTS idx_listings_published_at_desc
  ON public.listings (published_at DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS idx_listings_created_at_desc
  ON public.listings (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_listings_price_cents
  ON public.listings (price_cents)
  WHERE price_cents IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_listings_category_id
  ON public.listings (category_id);

CREATE INDEX IF NOT EXISTS idx_machine_details_brand_id
  ON public.machine_details (brand_id);

CREATE INDEX IF NOT EXISTS idx_machine_details_year
  ON public.machine_details (year);

CREATE INDEX IF NOT EXISTS idx_rural_property_type
  ON public.rural_property_details (property_type);

CREATE INDEX IF NOT EXISTS idx_rural_area_hectares
  ON public.rural_property_details (area_hectares);

CREATE INDEX IF NOT EXISTS idx_listing_photos_listing_position
  ON public.listing_photos (listing_id, position);

CREATE INDEX IF NOT EXISTS idx_categories_listing_type_active
  ON public.categories (listing_type, is_active);

CREATE INDEX IF NOT EXISTS idx_brands_active
  ON public.brands (is_active);

-- Type integrity: detail rows must match listing_type; listing cannot have both detail types.
CREATE OR REPLACE FUNCTION public.enforce_listing_detail_type()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  lt public.listing_type;
BEGIN
  IF TG_TABLE_NAME = 'machine_details' THEN
    SELECT listing_type INTO lt FROM public.listings WHERE id = NEW.listing_id;
    IF lt IS NULL THEN
      RAISE EXCEPTION 'listing % not found', NEW.listing_id;
    END IF;
    IF lt <> 'machine' THEN
      RAISE EXCEPTION 'machine_details only allowed for listing_type=machine';
    END IF;
    IF EXISTS (SELECT 1 FROM public.rural_property_details WHERE listing_id = NEW.listing_id) THEN
      RAISE EXCEPTION 'listing cannot have both machine and rural details';
    END IF;
  ELSIF TG_TABLE_NAME = 'rural_property_details' THEN
    SELECT listing_type INTO lt FROM public.listings WHERE id = NEW.listing_id;
    IF lt IS NULL THEN
      RAISE EXCEPTION 'listing % not found', NEW.listing_id;
    END IF;
    IF lt <> 'rural_property' THEN
      RAISE EXCEPTION 'rural_property_details only allowed for listing_type=rural_property';
    END IF;
    IF EXISTS (SELECT 1 FROM public.machine_details WHERE listing_id = NEW.listing_id) THEN
      RAISE EXCEPTION 'listing cannot have both machine and rural details';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_machine_details_type ON public.machine_details;
CREATE TRIGGER trg_machine_details_type
  BEFORE INSERT OR UPDATE ON public.machine_details
  FOR EACH ROW EXECUTE FUNCTION public.enforce_listing_detail_type();

DROP TRIGGER IF EXISTS trg_rural_details_type ON public.rural_property_details;
CREATE TRIGGER trg_rural_details_type
  BEFORE INSERT OR UPDATE ON public.rural_property_details
  FOR EACH ROW EXECUTE FUNCTION public.enforce_listing_detail_type();

-- Prevent changing listing_type when incompatible detail rows exist
CREATE OR REPLACE FUNCTION public.enforce_listing_type_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.listing_type IS DISTINCT FROM OLD.listing_type THEN
    IF NEW.listing_type = 'machine' AND EXISTS (
      SELECT 1 FROM public.rural_property_details WHERE listing_id = NEW.id
    ) THEN
      RAISE EXCEPTION 'cannot set listing_type=machine while rural_property_details exist';
    END IF;
    IF NEW.listing_type = 'rural_property' AND EXISTS (
      SELECT 1 FROM public.machine_details WHERE listing_id = NEW.id
    ) THEN
      RAISE EXCEPTION 'cannot set listing_type=rural_property while machine_details exist';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_listings_type_change ON public.listings;
CREATE TRIGGER trg_listings_type_change
  BEFORE UPDATE OF listing_type ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_listing_type_change();

-- Category must match listing type when set
CREATE OR REPLACE FUNCTION public.enforce_listing_category_type()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  cat_type public.listing_type;
BEGIN
  IF NEW.category_id IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT listing_type INTO cat_type FROM public.categories WHERE id = NEW.category_id;
  IF cat_type IS NULL THEN
    RAISE EXCEPTION 'category % not found', NEW.category_id;
  END IF;
  IF cat_type <> NEW.listing_type THEN
    RAISE EXCEPTION 'category listing_type must match listing.listing_type';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_listings_category_type ON public.listings;
CREATE TRIGGER trg_listings_category_type
  BEFORE INSERT OR UPDATE OF category_id, listing_type ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_listing_category_type();
