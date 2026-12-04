// people_props pack registry: people (R6 cast, poses, faces, crowd) + horror props + normal (day) props
import { ITEMS as PEOPLE } from '../people/people_items.js';
import { ITEMS as PROPS } from '../props/horror_items.js';
import { ITEMS as DAY_PROPS } from '../props/home_day.js';
export const ITEMS = [...PEOPLE, ...PROPS, ...DAY_PROPS];
