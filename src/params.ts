import { defineParams } from '@sveltejs/kit/params';

const int = (param: string, max: number) => (/^[1-9]\d{0,2}$/.test(param) && Number(param) <= max ? Number(param) : undefined);

export const params = defineParams({
  surah: (param) => int(param, 114),
  ayah: (param) => int(param, 286),
});
