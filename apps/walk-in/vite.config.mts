import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const viteConfig = defineConfig(({ mode }) => {
    return {
        // In dev environments, don't clear the terminal after files update
        clearScreen: mode !== 'development',
        plugins: [tailwindcss()],
        resolve: {
            alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
        },
    }
})

export default viteConfig
