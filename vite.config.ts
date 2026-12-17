import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;

          // 只拆自包含的重包。react 必须显式归位：只要它落在某个 manualChunk 里，
          // 那个 chunk 就会变成入口的静态依赖（之前是 vendor-motion，去掉后又变成
          // vendor-mdpreview，994 kB），首屏反而更重。单独拆成 vendor-react 后，
          // 入口只依赖它 + 自己的业务代码。
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          // framer-motion 已不在首屏链路上（Layout / Home / 介绍页都换成了 CSS 动画），
          // 不要再强拆成独立 chunk，交给 rollup 跟着需要它的懒加载页面走。
          if (id.includes('@uiw/react-md-editor')) return 'vendor-mdeditor';
          if (id.includes('@uiw/react-markdown-preview')) return 'vendor-mdpreview';
          if (id.includes('xlsx')) return 'vendor-xlsx';
          // pdfjs 的 `?url` worker 引用只是个字符串，别把它并进 vendor-pdfjs，
          // 否则任何静态 import 这个字符串的模块都会连带把 483 kB 的 pdfjs 拉进首屏。
          if (id.includes('pdfjs-dist') && !id.includes('?url')) return 'vendor-pdfjs';
          if (id.includes('@supabase')) return 'vendor-supabase';
          if (id.includes('recharts')) return 'vendor-recharts';
        },
      },
    },
  },
})
