INSERT INTO public.categories (name, slug, description, sort_order) VALUES
  ('Mathematics', 'mathematics', 'Proofs, number theory, combinatorics, linear algebra, and calculus written in Bangla.', 1),
  ('Competitive Programming', 'competitive-programming', 'Algorithms, data structures, problem-solving patterns, and contest editorials.', 2),
  ('Computer Science', 'computer-science', 'Foundations of computation, systems thinking, complexity theory, and software architecture.', 3),
  ('Other Topics', 'other-topics', 'Essays on learning, tools, technical writing, and curiosity-driven explorations.', 4)
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, sort_order = EXCLUDED.sort_order;

INSERT INTO public.tags (name, slug) VALUES
  ('Combinatorics', 'combinatorics'),
  ('Discrete Mathematics', 'discrete-mathematics'),
  ('Number Theory', 'number-theory'),
  ('Graph Theory', 'graph-theory'),
  ('Data Structures', 'data-structures'),
  ('Dynamic Programming', 'dynamic-programming'),
  ('Calculus', 'calculus'),
  ('Proof Techniques', 'proof-techniques')
ON CONFLICT (slug) DO NOTHING;
