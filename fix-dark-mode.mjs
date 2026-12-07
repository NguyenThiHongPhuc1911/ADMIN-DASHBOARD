import fs from 'fs';
import path from 'path';

const pagesDir = path.join(process.cwd(), 'app', 'dashboard');

function replaceInFile(filePath) {
    let content = fs.readFileSync(filePath, 'utf-8');
    
    // Replace typical hardcoded light mode colors with dark mode equivalents
    content = content.replace(/bg-white/g, "bg-white dark:bg-slate-900");
    content = content.replace(/bg-slate-50(?!\/)/g, "bg-slate-50 dark:bg-slate-800/50");
    content = content.replace(/bg-slate-100/g, "bg-slate-100 dark:bg-slate-800");
    content = content.replace(/text-slate-700/g, "text-slate-700 dark:text-slate-200");
    content = content.replace(/text-slate-800/g, "text-slate-800 dark:text-slate-200");
    content = content.replace(/text-slate-900/g, "text-slate-900 dark:text-slate-100");
    content = content.replace(/text-slate-600/g, "text-slate-600 dark:text-slate-300");
    content = content.replace(/text-slate-500/g, "text-slate-500 dark:text-slate-400");
    content = content.replace(/border-slate-200/g, "border-slate-200 dark:border-slate-700");
    content = content.replace(/border-slate-300/g, "border-slate-300 dark:border-slate-600");

    // Clean up if we accidentally duplicated dark: classes
    content = content.replace(/dark:bg-slate-900 dark:bg-slate-900/g, "dark:bg-slate-900");
    
    fs.writeFileSync(filePath, content, 'utf-8');
}

function walkDir(dir) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            walkDir(fullPath);
        } else if (fullPath.endsWith('.tsx') || fullPath.endsWith('.ts')) {
            replaceInFile(fullPath);
        }
    }
}

walkDir(pagesDir);
console.log('Fixed dark mode colors in app/dashboard');
