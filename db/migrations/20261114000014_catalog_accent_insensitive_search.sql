-- Accent-insensitive movie search: "Trai" must find "Trại Buôn Người".
-- The fold is a plain translate() so it is immutable and can back an expression index.
create or replace function catalog.fold_search_text(value text)
returns text
language sql
immutable
parallel safe
as $$
  select lower(translate(coalesce(value, ''), 'àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ', 'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyydaaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd'))
$$;

create index if not exists movies_folded_search_idx
  on catalog.movies
  using gin (to_tsvector('simple', catalog.fold_search_text(coalesce(title, '') || ' ' || coalesce(synopsis, ''))))
  where status = 'published';
