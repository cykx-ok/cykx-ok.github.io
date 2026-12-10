// ==================== 修复补丁 ====================
(function() {
    // 1. 如果 window.storage 不存在，用 localStorage 模拟异步存储
    if (!window.storage) {
        const storage = {
            get: (key) => new Promise((resolve) => {
                try {
                    const value = localStorage.getItem(key);
                    resolve({ value: value });
                } catch (e) {
                    resolve({ value: null });
                }
            }),
            set: (key, value) => new Promise((resolve) => {
                try {
                    localStorage.setItem(key, value);
                    resolve();
                } catch (e) {
                    resolve();
                }
            }),
            delete: (key) => new Promise((resolve) => {
                try {
                    localStorage.removeItem(key);
                    resolve();
                } catch (e) {
                    resolve();
                }
            })
        };
        window.storage = storage;
        console.log('[storage] 已初始化为 localStorage 适配器');
    }

    // 2. 确保所有导航相关函数暴露在 window 上（防止内联 onclick 找不到）
    const ensureGlobal = (fn, name) => {
        if (typeof window[name] === 'undefined') {
            window[name] = fn;
        }
    };
    // 这些函数将在后续定义，先占位，最终会被真正的函数覆盖
    window.goNav = window.goNav || function() { console.warn('goNav 延迟定义'); };
    window.goBack = window.goBack || function() { console.warn('goBack 延迟定义'); };
    window.filterTag = window.filterTag || function() { console.warn('filterTag 延迟定义'); };
    window.toggleDark = window.toggleDark || function() { console.warn('toggleDark 延迟定义'); };
    window.toggleMode = window.toggleMode || function() { console.warn('toggleMode 延迟定义'); };
    window.openPost = window.openPost || function() { console.warn('openPost 延迟定义'); };
    window.editPost = window.editPost || function() { console.warn('editPost 延迟定义'); };
    window.delPost = window.delPost || function() { console.warn('delPost 延迟定义'); };
    window.togglePin = window.togglePin || function() { console.warn('togglePin 延迟定义'); };
    window.savePost = window.savePost || function() { console.warn('savePost 延迟定义'); };
    window.cancelWrite = window.cancelWrite || function() { console.warn('cancelWrite 延迟定义'); };
    window.openPreview = window.openPreview || function() { console.warn('openPreview 延迟定义'); };
    window.closePreview = window.closePreview || function() { console.warn('closePreview 延迟定义'); };
    window.doPublish = window.doPublish || function() { console.warn('doPublish 延迟定义'); };
    window.addSeries = window.addSeries || function() { console.warn('addSeries 延迟定义'); };
    window.deleteSeries = window.deleteSeries || function() { console.warn('deleteSeries 延迟定义'); };
    window.updateSeriesField = window.updateSeriesField || function() { console.warn('updateSeriesField 延迟定义'); };
    window.openSeriesModal = window.openSeriesModal || function() { console.warn('openSeriesModal 延迟定义'); };
    window.closeSeriesModal = window.closeSeriesModal || function() { console.warn('closeSeriesModal 延迟定义'); };
    window.selectSeries = window.selectSeries || function() { console.warn('selectSeries 延迟定义'); };
    window.submitCheckin = window.submitCheckin || function() { console.warn('submitCheckin 延迟定义'); };
    window.editCheckin = window.editCheckin || function() { console.warn('editCheckin 延迟定义'); };
    window.deleteCheckin = window.deleteCheckin || function() { console.warn('deleteCheckin 延迟定义'); };
    window.filterLife = window.filterLife || function() { console.warn('filterLife 延迟定义'); };
    window.toggleCiForm = window.toggleCiForm || function() { console.warn('toggleCiForm 延迟定义'); };
    window.pickMood = window.pickMood || function() { console.warn('pickMood 延迟定义'); };
    window.handleCiImg = window.handleCiImg || function() { console.warn('handleCiImg 延迟定义'); };
    window.exportData = window.exportData || function() { console.warn('exportData 延迟定义'); };
    window.importData = window.importData || function() { console.warn('importData 延迟定义'); };
    window.exportPublicHTML = window.exportPublicHTML || function() { console.warn('exportPublicHTML 延迟定义'); };
    window.toggleImmersive = window.toggleImmersive || function() { console.warn('toggleImmersive 延迟定义'); };
    window.exitImmersive = window.exitImmersive || function() { console.warn('exitImmersive 延迟定义'); };
    window.openLightbox = window.openLightbox || function() { console.warn('openLightbox 延迟定义'); };
    window.closeLightbox = window.closeLightbox || function() { console.warn('closeLightbox 延迟定义'); };
    window.copyCode = window.copyCode || function() { console.warn('copyCode 延迟定义'); };
    window.runJS = window.runJS || function() { console.warn('runJS 延迟定义'); };
    window.tblOp = window.tblOp || function() { console.warn('tblOp 延迟定义'); };
    window.addBlockAfter = window.addBlockAfter || function() { console.warn('addBlockAfter 延迟定义'); };
    window.deleteBlock = window.deleteBlock || function() { console.warn('deleteBlock 延迟定义'); };
    window.updateBlockField = window.updateBlockField || function() { console.warn('updateBlockField 延迟定义'); };
    window.uploadBlockImage = window.uploadBlockImage || function() { console.warn('uploadBlockImage 延迟定义'); };
    window.undoEditor = window.undoEditor || function() { console.warn('undoEditor 延迟定义'); };
    window.redoEditor = window.redoEditor || function() { console.warn('redoEditor 延迟定义'); };
    window.openCmd = window.openCmd || function() { console.warn('openCmd 延迟定义'); };
    window.closeCmd = window.closeCmd || function() { console.warn('closeCmd 延迟定义'); };
    window.startFluid = window.startFluid || function() { console.warn('startFluid 延迟定义'); };
    window.startNebula = window.startNebula || function() { console.warn('startNebula 延迟定义'); };
    window.startFractal = window.startFractal || function() { console.warn('startFractal 延迟定义'); };
    window.startAurora = window.startAurora || function() { console.warn('startAurora 延迟定义'); };
    window.startKaleidoscope = window.startKaleidoscope || function() { console.warn('startKaleidoscope 延迟定义'); };
    window.startOcean = window.startOcean || function() { console.warn('startOcean 延迟定义'); };
    window.stopLabEffect = window.stopLabEffect || function() { console.warn('stopLabEffect 延迟定义'); };
})();
// ==================== 补丁结束 ====================

