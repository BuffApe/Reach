import { defineMigration } from '@buffcore/db';

/**
 * C-143: a playbook turned on before C-138 keeps the recipe she read then (`flows_flow.playbook_recipe`),
 * so its waits still read "Wait two days". Each wait title that is still the old wording, in English or
 * Spanish, becomes C-138's ("Then, 2 days later"); a title she wrote herself stays hers. Only the stored
 * words change: the flow stays on, and its steps and the people in it are not touched.
 *
 * Down changes nothing: the release before this one reads a kept title as it is, so the new words read
 * right there too, and a playbook turned on since C-138 had them already.
 */
export default defineMigration({
  name: '0026-wait-wording',
  up: `with "words" ("playbook", "step", "old", "new") as (values
  ('welcome', 'wait-1', 'Wait two days', 'Then, 2 days later'),
  ('welcome', 'wait-1', 'Espera dos días', 'Después, 2 días más tarde'),
  ('welcome', 'wait-2', 'Wait five days', 'Then, 5 days later'),
  ('welcome', 'wait-2', 'Espera cinco días', 'Después, 5 días más tarde'),
  ('trial-ending', 'wait', 'Wait two days', 'Then, 2 days later'),
  ('trial-ending', 'wait', 'Espera dos días', 'Después, 2 días más tarde'),
  ('onboarding', 'wait', 'Wait one day', 'Then, 1 day later'),
  ('onboarding', 'wait', 'Espera un día', 'Después, 1 día más tarde'),
  ('onboarding', 'wait-2', 'Wait three days', 'Then, 3 days later'),
  ('onboarding', 'wait-2', 'Espera tres días', 'Después, 3 días más tarde'),
  ('beta-feedback', 'wait', 'Wait two weeks', 'Then, 2 weeks later'),
  ('beta-feedback', 'wait', 'Espera dos semanas', 'Después, 2 semanas más tarde'),
  ('review', 'wait', 'Wait three days', 'Then, 3 days later'),
  ('review', 'wait', 'Espera tres días', 'Después, 3 días más tarde')
)
update "flows_flow" as "f" set "playbook_recipe" = (
  select jsonb_agg(
    coalesce(
      (select jsonb_set("e"."step", '{title}', to_jsonb("w"."new"))
       from "words" as "w"
       where "w"."playbook" = "f"."playbook" and "w"."step" = "e"."step" ->> 'id'
         and "w"."old" = "e"."step" ->> 'title'),
      "e"."step")
    order by "e"."at")
  from jsonb_array_elements("f"."playbook_recipe") with ordinality as "e" ("step", "at")
)
where "f"."playbook" in (select "playbook" from "words")
  and jsonb_typeof("f"."playbook_recipe") = 'array'
  and exists (
    select 1 from jsonb_array_elements("f"."playbook_recipe") as "s" ("step"), "words" as "w"
    where "w"."playbook" = "f"."playbook" and "w"."step" = "s"."step" ->> 'id'
      and "w"."old" = "s"."step" ->> 'title'
  );`,
  down: `select 1;`,
});
