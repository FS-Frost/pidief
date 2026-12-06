// Route parameter matchers (Kit 3: one file exporting `params`).
// page: a tool or info page slug in either language ('/merge' and '/unir').
import { defineParams } from '@sveltejs/kit/params';
import { fromSlug } from '#lib/tools/registry.ts';

export const params = defineParams({
	page: (param: string) => (fromSlug(param) ? param : undefined)
});
