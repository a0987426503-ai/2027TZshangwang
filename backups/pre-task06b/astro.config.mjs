// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
// 正式域名确定后，可在此配置 site（例如：site: 'https://example.com'）
// 或通过环境变量 PUBLIC_SITE_URL 启用 Canonical 与绝对路径 Sitemap
export default defineConfig({
  vite: {
    plugins: [tailwindcss()],
  },
});
