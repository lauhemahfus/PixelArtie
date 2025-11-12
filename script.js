// ===================================
// PIXELARTIE - PROFESSIONAL PIXEL ART EDITOR
// ===================================

class Layer {
    constructor(width, height, name = 'Layer') {
        this.id = `layer-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        this.name = name;
        this.width = width;
        this.height = height;
        this.opacity = 1.0;
        this.visible = true;
        this.locked = false;
        
        this.canvas = document.createElement('canvas');
        this.canvas.width = width;
        this.canvas.height = height;
        this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
        this.ctx.imageSmoothingEnabled = false;
    }

    getPixel(x, y) {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) return null;
        const imageData = this.ctx.getImageData(x, y, 1, 1);
        const [r, g, b, a] = imageData.data;
        return a === 0 ? 'transparent' : `rgba(${r},${g},${b},${a/255})`;
    }

    setPixel(x, y, color) {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
        this.ctx.fillStyle = color;
        this.ctx.fillRect(x, y, 1, 1);
    }

    clear() {
        this.ctx.clearRect(0, 0, this.width, this.height);
    }

    clone() {
        const cloned = new Layer(this.width, this.height, this.name);
        cloned.ctx.drawImage(this.canvas, 0, 0);
        cloned.opacity = this.opacity;
        cloned.visible = this.visible;
        cloned.locked = this.locked;
        return cloned;
    }

    resize(newWidth, newHeight) {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = this.width;
        tempCanvas.height = this.height;
        const tempCtx = tempCanvas.getContext('2d');
        tempCtx.drawImage(this.canvas, 0, 0);

        this.canvas.width = newWidth;
        this.canvas.height = newHeight;
        this.width = newWidth;
        this.height = newHeight;
        this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
        this.ctx.imageSmoothingEnabled = false;
        
        this.ctx.drawImage(tempCanvas, 0, 0);
    }

    scale(factor) {
        const newWidth = this.width * factor;
        const newHeight = this.height * factor;
        
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = this.width;
        tempCanvas.height = this.height;
        const tempCtx = tempCanvas.getContext('2d');
        tempCtx.drawImage(this.canvas, 0, 0);

        this.canvas.width = newWidth;
        this.canvas.height = newHeight;
        this.width = newWidth;
        this.height = newHeight;
        this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
        this.ctx.imageSmoothingEnabled = false;

        for (let y = 0; y < newHeight; y++) {
            for (let x = 0; x < newWidth; x++) {
                const srcX = Math.floor(x / factor);
                const srcY = Math.floor(y / factor);
                const pixel = tempCtx.getImageData(srcX, srcY, 1, 1);
                this.ctx.putImageData(pixel, x, y);
            }
        }
    }
}

class LayerManager {
    constructor(width, height) {
        this.layers = [];
        this.activeLayerIndex = 0;
        this.width = width;
        this.height = height;
        this.addLayer('Background');
    }

    addLayer(name = `Layer ${this.layers.length + 1}`) {
        const layer = new Layer(this.width, this.height, name);
        this.layers.push(layer);
        this.activeLayerIndex = this.layers.length - 1;
        return layer;
    }

    deleteLayer(index) {
        if (this.layers.length <= 1) return false;
        this.layers.splice(index, 1);
        this.activeLayerIndex = Math.min(this.activeLayerIndex, this.layers.length - 1);
        return true;
    }

    getActiveLayer() {
        return this.layers[this.activeLayerIndex];
    }

    resizeAll(newWidth, newHeight) {
        this.width = newWidth;
        this.height = newHeight;
        this.layers.forEach(layer => layer.resize(newWidth, newHeight));
    }

    scaleAll(factor) {
        this.width *= factor;
        this.height *= factor;
        this.layers.forEach(layer => layer.scale(factor));
    }
}

class Selection {
    constructor() {
        this.active = false;
        this.x = 0;
        this.y = 0;
        this.width = 0;
        this.height = 0;
        this.clipboardData = null;
        this.isDragging = false;
        this.dragOffsetX = 0;
        this.dragOffsetY = 0;
    }

    start(x, y) {
        this.active = true;
        this.x = x;
        this.y = y;
        this.width = 0;
        this.height = 0;
    }

    update(x, y) {
        this.width = x - this.x;
        this.height = y - this.y;
    }

    normalize() {
        if (this.width < 0) {
            this.x += this.width;
            this.width = Math.abs(this.width);
        }
        if (this.height < 0) {
            this.y += this.height;
            this.height = Math.abs(this.height);
        }
    }

    contains(x, y) {
        return x >= this.x && x < this.x + this.width &&
               y >= this.y && y < this.y + this.height;
    }

    copy(layer) {
        if (!this.active || this.width === 0 || this.height === 0) return null;
        const canvas = document.createElement('canvas');
        canvas.width = this.width;
        canvas.height = this.height;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(layer.canvas, this.x, this.y, this.width, this.height, 0, 0, this.width, this.height);
        return canvas;
    }

    cut(layer) {
        const data = this.copy(layer);
        if (data) {
            layer.ctx.clearRect(this.x, this.y, this.width, this.height);
        }
        return data;
    }

    paste(layer, x, y) {
        if (!this.clipboardData) return;
        layer.ctx.drawImage(this.clipboardData, x, y);
    }

    move(layer, newX, newY) {
        if (!this.clipboardData) return;
        layer.ctx.clearRect(this.x, this.y, this.width, this.height);
        layer.ctx.drawImage(this.clipboardData, newX, newY);
        this.x = newX;
        this.y = newY;
    }

    clear() {
        this.active = false;
        this.width = 0;
        this.height = 0;
        this.isDragging = false;
    }
}

class HistoryManager {
    constructor(maxSteps = 1000) {
        this.maxSteps = maxSteps;
        this.history = [];
        this.currentIndex = -1;
    }

    push(state) {
        if (this.currentIndex < this.history.length - 1) {
            this.history = this.history.slice(0, this.currentIndex + 1);
        }
        
        this.history.push(state);
        this.currentIndex++;

        if (this.history.length > this.maxSteps) {
            this.history.shift();
            this.currentIndex--;
        }
    }

    undo() {
        if (this.currentIndex > 0) {
            this.currentIndex--;
            return this.history[this.currentIndex];
        }
        return null;
    }

    redo() {
        if (this.currentIndex < this.history.length - 1) {
            this.currentIndex++;
            return this.history[this.currentIndex];
        }
        return null;
    }

    canUndo() {
        return this.currentIndex > 0;
    }

    canRedo() {
        return this.currentIndex < this.history.length - 1;
    }

    clear() {
        this.history = [];
        this.currentIndex = -1;
    }
}

class PixelArtie {
    constructor() {
        this.canvas = document.getElementById('pixelCanvas');
        this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
        this.ctx.imageSmoothingEnabled = false;
        
        this.gridWidth = 32;
        this.gridHeight = 32;
        this.pixelSize = 15;
        this.zoom = 1;
        
        this.layerManager = new LayerManager(this.gridWidth, this.gridHeight);
        this.historyManager = new HistoryManager(1000);
        this.selection = new Selection();
        
        this.currentColor = '#2563eb';
        this.currentTool = 'brush';
        this.isDrawing = false;
        this.showGrid = true;
        this.gridColor = '#e0e0e0';
        this.symmetryMode = 'none'; // 'none', 'x', 'y'
        this.isPanning = false;
        this.panStartX = 0;
        this.panStartY = 0;
        
        // Performance optimizations
        this.renderRequested = false;
        this.lastDrawnPixel = { x: -1, y: -1 };
        
        this.init();
    }

    init() {
        this.setupCanvas();
        this.setupEventListeners();
        this.setupKeyboardShortcuts();
        this.renderLayersPanel();
        this.render();
        this.saveState();
        this.loadFromLocalStorage();
        this.startAutoSave();
        
        // Show canvas size modal on first load if no saved data
        if (!localStorage.getItem('pixelartie-autosave')) {
            setTimeout(() => {
                document.getElementById('canvasSizeModal').classList.add('active');
            }, 500);
        }
    }

    setupCanvas() {
        const totalWidth = this.gridWidth * this.pixelSize;
        const totalHeight = this.gridHeight * this.pixelSize;
        
        this.canvas.width = totalWidth;
        this.canvas.height = totalHeight;
        
        // Apply zoom via CSS without distorting pixels
        const wrapper = document.getElementById('canvasWrapper');
        if (wrapper) {
            wrapper.style.transform = `scale(${this.zoom})`;
            wrapper.style.transformOrigin = 'center center';
        }
        
        // Keep canvas at actual size
        this.canvas.style.width = `${totalWidth}px`;
        this.canvas.style.height = `${totalHeight}px`;
        
        // Reset context for performance
        this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
        this.ctx.imageSmoothingEnabled = false;
        
        this.updateCanvasInfo();
    }

    updateCanvasInfo() {
        const sizeEl = document.getElementById('canvasSize');
        const zoomEl = document.getElementById('zoomLevel');
        if (sizeEl) sizeEl.textContent = `${this.gridWidth}×${this.gridHeight}`;
        if (zoomEl) zoomEl.textContent = `${Math.round(this.zoom * 100)}%`;
    }

    setupEventListeners() {
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mouseup', () => this.handleMouseUp());
        this.canvas.addEventListener('mouseleave', () => this.handleMouseUp());

        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            this.handleMouseDown(touch);
        }, { passive: false });
        
        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            this.handleMouseMove(touch);
        }, { passive: false });
        
        this.canvas.addEventListener('touchend', () => this.handleMouseUp());

        document.querySelectorAll('.tool-btn').forEach(btn => {
            btn.addEventListener('click', () => this.selectTool(btn.dataset.tool));
        });

        this.setupUIControls();
        this.setupModalControls();
        this.setupLayerControls();
        this.setupColorControls();
    }

    setupUIControls() {
        document.getElementById('undoBtn')?.addEventListener('click', () => this.undo());
        document.getElementById('redoBtn')?.addEventListener('click', () => this.redo());
        document.getElementById('clearBtn')?.addEventListener('click', () => this.clearCanvas());
        document.getElementById('toggleGridBtn')?.addEventListener('click', () => this.toggleGrid());
        document.getElementById('zoomInBtn')?.addEventListener('click', () => this.zoomIn());
        document.getElementById('zoomOutBtn')?.addEventListener('click', () => this.zoomOut());
        
        // Symmetry dropdown
        document.getElementById('symmetryBtn')?.addEventListener('click', (e) => {
            e.stopPropagation();
            const menu = document.getElementById('symmetryMenu');
            menu.classList.toggle('active');
        });
        
        document.getElementById('symmetryOff')?.addEventListener('click', () => {
            this.symmetryMode = 'none';
            document.getElementById('symmetryBtn').classList.remove('active');
            document.getElementById('symmetryMenu').classList.remove('active');
        });
        
        document.getElementById('symmetryX')?.addEventListener('click', () => {
            this.symmetryMode = 'x';
            document.getElementById('symmetryBtn').classList.add('active');
            document.getElementById('symmetryMenu').classList.remove('active');
        });
        
        document.getElementById('symmetryY')?.addEventListener('click', () => {
            this.symmetryMode = 'y';
            document.getElementById('symmetryBtn').classList.add('active');
            document.getElementById('symmetryMenu').classList.remove('active');
        });
        
        document.getElementById('resizeCanvasBtn')?.addEventListener('click', () => this.openResizeModal());
        
        document.getElementById('mainMenuBtn')?.addEventListener('click', () => this.toggleMenu());
        document.getElementById('newProjectBtn')?.addEventListener('click', () => this.newProject());
        document.getElementById('saveProjectBtn')?.addEventListener('click', () => this.saveProject());
        document.getElementById('loadProjectBtn')?.addEventListener('click', () => document.getElementById('pixFileInput').click());
        document.getElementById('exportBtn')?.addEventListener('click', () => this.openExportModal());
        
        // Mobile layers button
        document.getElementById('layersBtn')?.addEventListener('click', () => {
            document.getElementById('mobileLayersModal').classList.add('active');
            this.renderLayersPanel();
        });
        
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.dropdown')) {
                document.querySelectorAll('.dropdown-menu').forEach(menu => menu.classList.remove('active'));
            }
        });
    }

    setupModalControls() {
        document.getElementById('closeCanvasSizeModal')?.addEventListener('click', () => {
            document.getElementById('canvasSizeModal').classList.remove('active');
        });
        
        document.querySelectorAll('.size-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const size = parseInt(btn.dataset.size);
                const warning = document.getElementById('sizeWarning');
                if (warning) {
                    warning.style.display = (size > 64) ? 'flex' : 'none';
                }
                
                // Update active state
                document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                
                // Update custom inputs to match
                document.getElementById('customWidth').value = size;
                document.getElementById('customHeight').value = size;
                
                // Apply the size
                this.setCanvasSize(size, size);
            });
        });
        
        document.getElementById('setCustomSize')?.addEventListener('click', () => {
            const width = parseInt(document.getElementById('customWidth').value);
            const height = parseInt(document.getElementById('customHeight').value);
            if (width > 0 && height > 0) {
                this.setCanvasSize(width, height);
            }
        });

        ['customWidth', 'customHeight'].forEach(id => {
            document.getElementById(id)?.addEventListener('input', () => {
                const width = parseInt(document.getElementById('customWidth').value) || 0;
                const height = parseInt(document.getElementById('customHeight').value) || 0;
                const warning = document.getElementById('sizeWarning');
                warning.style.display = (width > 64 || height > 64 || width > 2048 || height > 2048) ? 'flex' : 'none';
                
                // Remove active state from preset buttons
                document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('active'));
            });
        });
        
        document.getElementById('closeResizeModal')?.addEventListener('click', () => {
            document.getElementById('resizeModal').classList.remove('active');
        });
        
        document.querySelectorAll('input[name="resizeMode"]').forEach(radio => {
            radio.addEventListener('change', () => {
                document.getElementById('expandInputs').style.display = radio.value === 'expand' ? 'block' : 'none';
                document.getElementById('scaleInputs').style.display = radio.value === 'scale' ? 'block' : 'none';
            });
        });
        
        document.querySelectorAll('.scale-factor-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.scale-factor-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                document.getElementById('customScaleFactor').value = '';
            });
        });
        
        document.getElementById('applyResize')?.addEventListener('click', () => this.applyResize());
        
        document.getElementById('closeExportModal')?.addEventListener('click', () => {
            document.getElementById('exportModal').classList.remove('active');
        });
        
        document.querySelectorAll('.format-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.format-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });
        
        document.querySelectorAll('.scale-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.scale-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                document.getElementById('customScale').value = '';
            });
        });
        
        document.getElementById('exportDownloadBtn')?.addEventListener('click', () => this.executeExport());
        
        document.getElementById('pixFileInput')?.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) this.loadProject(file);
        });

        document.getElementById('confirmClose')?.addEventListener('click', () => this.closeConfirmModal(false));
        document.getElementById('confirmCancel')?.addEventListener('click', () => this.closeConfirmModal(false));
        document.getElementById('confirmOk')?.addEventListener('click', () => this.closeConfirmModal(true));
        
        [document.getElementById('canvasSizeModal'), 
         document.getElementById('exportModal'), 
         document.getElementById('resizeModal'),
         document.getElementById('mobileLayersModal')].forEach(modal => {
            modal?.addEventListener('click', (e) => {
                if (e.target === modal) modal.classList.remove('active');
            });
        });
    }

    setupLayerControls() {
        document.getElementById('addLayerBtn')?.addEventListener('click', () => {
            this.layerManager.addLayer(`Layer ${this.layerManager.layers.length + 1}`);
            this.renderLayersPanel();
            this.saveState();
            this.render();
        });
        
        document.getElementById('addLayerBtnMobile')?.addEventListener('click', () => {
            this.layerManager.addLayer(`Layer ${this.layerManager.layers.length + 1}`);
            this.renderLayersPanel();
            this.saveState();
            this.render();
        });
        
        document.getElementById('closeMobileLayersModal')?.addEventListener('click', () => {
            document.getElementById('mobileLayersModal').classList.remove('active');
        });
    }

    setupColorControls() {
        ['colorPicker', 'mobileColorPicker'].forEach(id => {
            document.getElementById(id)?.addEventListener('input', (e) => this.setColor(e.target.value));
        });
        
        ['colorInput', 'mobileColorInput'].forEach(id => {
            document.getElementById(id)?.addEventListener('change', (e) => {
                const color = e.target.value;
                if (/^#[0-9A-F]{6}$/i.test(color)) this.setColor(color);
            });
        });
        
        document.querySelectorAll('.palette-color:not(.add-color)').forEach(el => {
            el.addEventListener('click', () => this.setColor(el.dataset.color));
            el.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                if (document.querySelectorAll('.palette-color:not(.add-color)').length > 1) {
                    el.remove();
                    this.savePaletteToLocalStorage();
                }
            });
        });
        
        document.querySelectorAll('.mobile-palette-color').forEach(el => {
            el.addEventListener('click', () => this.setColor(el.dataset.color));
        });
        
        document.getElementById('addColorBtn')?.addEventListener('click', () => this.addColorToPalette());
        
        // Grid color controls
        document.getElementById('gridColorPicker')?.addEventListener('input', (e) => {
            this.gridColor = e.target.value;
            document.getElementById('gridColorInput').value = e.target.value;
            this.render();
        });
        
        document.getElementById('gridColorInput')?.addEventListener('change', (e) => {
            if (/^#[0-9A-F]{6}$/i.test(e.target.value)) {
                this.gridColor = e.target.value;
                document.getElementById('gridColorPicker').value = e.target.value;
                this.render();
            }
        });
    }

    addColorToPalette() {
        const palette = document.getElementById('colorPalette');
        const addBtn = document.getElementById('addColorBtn');
        const exists = Array.from(document.querySelectorAll('.palette-color:not(.add-color)'))
            .some(el => el.dataset.color === this.currentColor);
        
        if (!exists) {
            const colorDiv = document.createElement('div');
            colorDiv.className = 'palette-color';
            colorDiv.dataset.color = this.currentColor;
            colorDiv.style.backgroundColor = this.currentColor;
            colorDiv.title = this.currentColor;
            
            colorDiv.addEventListener('click', () => this.setColor(this.currentColor));
            colorDiv.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                if (document.querySelectorAll('.palette-color:not(.add-color)').length > 1) {
                    colorDiv.remove();
                    this.savePaletteToLocalStorage();
                }
            });
            
            palette.insertBefore(colorDiv, addBtn);
            this.savePaletteToLocalStorage();
        }
    }

    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            if (e.target.tagName === 'INPUT' && e.target.type !== 'checkbox' && e.target.type !== 'radio') return;

            const key = e.key.toLowerCase();
            const ctrl = e.ctrlKey || e.metaKey;

            if (ctrl) {
                switch(key) {
                    case 'z':
                        e.preventDefault();
                        e.shiftKey ? this.redo() : this.undo();
                        break;
                    case 'y':
                        e.preventDefault();
                        this.redo();
                        break;
                    case 'c':
                        e.preventDefault();
                        if (this.selection.active) {
                            this.selection.clipboardData = this.selection.copy(this.layerManager.getActiveLayer());
                        }
                        break;
                    case 'x':
                        e.preventDefault();
                        if (this.selection.active) {
                            this.selection.clipboardData = this.selection.cut(this.layerManager.getActiveLayer());
                            this.saveState();
                            this.render();
                        }
                        break;
                    case 'v':
                        e.preventDefault();
                        if (this.selection.clipboardData) {
                            this.selection.paste(this.layerManager.getActiveLayer(), this.selection.x, this.selection.y);
                            this.saveState();
                            this.render();
                        }
                        break;
                }
                return;
            }

            switch(key) {
                case 'b': this.selectTool('brush'); break;
                case 'e': this.selectTool('eraser'); break;
                case 'i': this.selectTool('eyedropper'); break;
                case 'f': this.selectTool('fill'); break;
                case 'p': this.selectTool('pan'); break;
                case 'm': this.selectTool('move'); break;
                case 'g': this.toggleGrid(); break;
                case '+': case '=': this.zoomIn(); break;
                case '-': case '_': this.zoomOut(); break;
            }
        });
    }

    getMousePos(e) {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;
        
        return {
            x: Math.floor(x / this.pixelSize),
            y: Math.floor(y / this.pixelSize)
        };
    }

    handleMouseDown(e) {
        const pos = this.getMousePos(e);
        const layer = this.layerManager.getActiveLayer();

        if (this.currentTool === 'pan') {
            this.isPanning = true;
            this.panStartX = e.clientX;
            this.panStartY = e.clientY;
            this.canvas.style.cursor = 'grabbing';
            return;
        }

        if (this.currentTool === 'move') {
            if (!this.selection.active) {
                this.selection.start(pos.x, pos.y);
                this.isDrawing = true;
            } else if (this.selection.contains(pos.x, pos.y)) {
                this.selection.isDragging = true;
                this.selection.dragOffsetX = pos.x - this.selection.x;
                this.selection.dragOffsetY = pos.y - this.selection.y;
                if (!this.selection.clipboardData) {
                    this.selection.clipboardData = this.selection.copy(layer);
                }
            }
            return;
        }

        if (layer.locked) return;

        if (this.currentTool === 'fill') {
            const targetColor = layer.getPixel(pos.x, pos.y);
            this.floodFill(pos.x, pos.y, this.currentColor, targetColor);
            this.saveState();
            // requestRender is called inside floodFill
            return;
        }

        if (this.currentTool === 'eyedropper') {
            const color = layer.getPixel(pos.x, pos.y);
            if (color && color !== 'transparent') this.setColor(color);
            return;
        }

        this.isDrawing = true;
        if (this.currentTool === 'brush' || this.currentTool === 'eraser') {
            this.drawPixel(pos.x, pos.y);
        }
    }

    handleMouseMove(e) {
        if (this.currentTool === 'pan' && this.isPanning) {
            const canvasArea = document.querySelector('.canvas-area');
            const deltaX = e.clientX - this.panStartX;
            const deltaY = e.clientY - this.panStartY;
            canvasArea.scrollLeft -= deltaX;
            canvasArea.scrollTop -= deltaY;
            this.panStartX = e.clientX;
            this.panStartY = e.clientY;
            return;
        }

        const pos = this.getMousePos(e);

        if (this.currentTool === 'move') {
            if (this.isDrawing && !this.selection.isDragging) {
                this.selection.update(pos.x, pos.y);
                this.requestRender();
            } else if (this.selection.isDragging) {
                const newX = pos.x - this.selection.dragOffsetX;
                const newY = pos.y - this.selection.dragOffsetY;
                this.selection.move(this.layerManager.getActiveLayer(), newX, newY);
                this.requestRender();
            }
            return;
        }

        if (this.isDrawing && (this.currentTool === 'brush' || this.currentTool === 'eraser')) {
            this.drawPixel(pos.x, pos.y);
        }
    }

    handleMouseUp() {
        if (this.isPanning) {
            this.isPanning = false;
            this.canvas.style.cursor = this.currentTool === 'pan' ? 'grab' : 'crosshair';
        }

        if (this.currentTool === 'move') {
            if (this.isDrawing) {
                this.selection.normalize();
                if (this.selection.width > 0 && this.selection.height > 0) {
                    this.selection.clipboardData = this.selection.copy(this.layerManager.getActiveLayer());
                }
                this.isDrawing = false;
                this.requestRender();
            } else if (this.selection.isDragging) {
                this.selection.isDragging = false;
                this.saveState();
            }
            return;
        }

        if (this.isDrawing) {
            this.saveState();
        }
        this.isDrawing = false;
        this.lastDrawnPixel = { x: -1, y: -1 }; // Reset for next stroke
    }

    drawPixel(x, y) {
        if (x < 0 || x >= this.gridWidth || y < 0 || y >= this.gridHeight) return;
        
        // Skip if same pixel drawn consecutively (optimization for dragging)
        if (x === this.lastDrawnPixel.x && y === this.lastDrawnPixel.y) return;
        this.lastDrawnPixel = { x, y };
        
        const layer = this.layerManager.getActiveLayer();
        const color = this.currentTool === 'eraser' ? 'transparent' : this.currentColor;
        
        layer.setPixel(x, y, color);
        
        // Apply symmetry
        if (this.symmetryMode === 'x') {
            // Mirror horizontally (X-axis)
            const mirrorX = this.gridWidth - 1 - x;
            layer.setPixel(mirrorX, y, color);
        } else if (this.symmetryMode === 'y') {
            // Mirror vertically (Y-axis)
            const mirrorY = this.gridHeight - 1 - y;
            layer.setPixel(x, mirrorY, color);
        }
        
        this.requestRender();
    }

    floodFill(x, y, newColor, targetColor) {
        if (targetColor === newColor) return;
        
        const layer = this.layerManager.getActiveLayer();
        const stack = [[x, y]];
        const visited = new Set();
        
        // Batch pixel updates
        while (stack.length > 0) {
            const [cx, cy] = stack.pop();
            const key = `${cx},${cy}`;
            
            if (visited.has(key)) continue;
            if (cx < 0 || cx >= this.gridWidth || cy < 0 || cy >= this.gridHeight) continue;
            if (layer.getPixel(cx, cy) !== targetColor) continue;
            
            visited.add(key);
            layer.setPixel(cx, cy, newColor);
            
            stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
        }
        
        // Render once after all pixels are filled
        this.requestRender();
    }

    selectTool(tool) {
        this.currentTool = tool;
        document.querySelectorAll('.tool-btn').forEach(btn => btn.classList.remove('active'));
        const activeBtn = document.querySelector(`[data-tool="${tool}"]`);
        if (activeBtn) activeBtn.classList.add('active');

        if (tool === 'pan') {
            this.canvas.style.cursor = 'grab';
        } else if (tool === 'move') {
            this.canvas.style.cursor = 'move';
        } else {
            this.canvas.style.cursor = 'crosshair';
        }
        
        if (tool !== 'move') {
            this.selection.clear();
            this.render();
        }
    }

    setColor(color) {
        this.currentColor = color;
        ['colorPicker', 'colorInput', 'mobileColorPicker', 'mobileColorInput'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = color;
        });
    }

    toggleGrid() {
        this.showGrid = !this.showGrid;
        const btn = document.getElementById('toggleGridBtn');
        btn.style.background = this.showGrid ? 'var(--success)' : '';
        btn.style.color = this.showGrid ? 'white' : '';
        this.render();
    }

    zoomIn() {
        this.zoom = Math.min(this.zoom + 0.25, 5);
        this.setupCanvas();
        this.render();
    }

    zoomOut() {
        this.zoom = Math.max(this.zoom - 0.25, 0.25);
        this.setupCanvas();
        this.render();
    }

    toggleMenu() {
        const menu = document.getElementById('mainMenu');
        menu?.classList.toggle('active');
    }

    openResizeModal() {
        const modal = document.getElementById('resizeModal');
        document.getElementById('resizeWidth').value = this.gridWidth;
        document.getElementById('resizeHeight').value = this.gridHeight;
        modal?.classList.add('active');
        this.toggleMenu();
    }

    openExportModal() {
        document.getElementById('exportModal')?.classList.add('active');
        this.toggleMenu();
    }

    setCanvasSize(width, height) {
        // Show warning for large canvas sizes
        const sizeWarning = document.getElementById('sizeWarning');
        if (sizeWarning) {
            if (width > 64 || height > 64) {
                sizeWarning.style.display = 'flex';
            } else {
                sizeWarning.style.display = 'none';
            }
        }
        
        this.showConfirm('Change Canvas Size', `Change canvas size to ${width}×${height}? Current work will be cleared.`).then(confirmed => {
            if (confirmed) {
                this.gridWidth = width;
                this.gridHeight = height;
                this.layerManager = new LayerManager(width, height);
                
                // Reduce history size for large canvases to save memory
                const maxHistory = (width > 64 || height > 64) ? 50 : 1000;
                this.historyManager = new HistoryManager(maxHistory);
                
                this.selection.clear();
                this.setupCanvas();
                this.renderLayersPanel();
                this.saveState();
                this.render();
                document.getElementById('canvasSizeModal').classList.remove('active');
            }
        });
    }

    applyResize() {
        const mode = document.querySelector('input[name="resizeMode"]:checked').value;
        
        if (mode === 'expand') {
            const width = parseInt(document.getElementById('resizeWidth').value);
            const height = parseInt(document.getElementById('resizeHeight').value);
            if (width > 0 && height > 0) {
                this.gridWidth = width;
                this.gridHeight = height;
                this.layerManager.resizeAll(width, height);
                this.setupCanvas();
                this.saveState();
                this.render();
                document.getElementById('resizeModal').classList.remove('active');
            }
        } else {
            const activeFactor = document.querySelector('.scale-factor-btn.active');
            const customValue = document.getElementById('customScaleFactor').value;
            let factor = customValue ? parseFloat(customValue) : (activeFactor ? parseFloat(activeFactor.dataset.factor) : 2);
            
            if (factor > 0 && factor !== 1) {
                // Support both scale up and scale down
                if (factor < 1) {
                    // Scale down
                    const newWidth = Math.max(1, Math.round(this.gridWidth * factor));
                    const newHeight = Math.max(1, Math.round(this.gridHeight * factor));
                    
                    // Create temporary scaled canvas
                    const tempCanvas = document.createElement('canvas');
                    tempCanvas.width = newWidth;
                    tempCanvas.height = newHeight;
                    const tempCtx = tempCanvas.getContext('2d');
                    tempCtx.imageSmoothingEnabled = false;
                    
                    this.layerManager.layers.forEach(layer => {
                        const layerTemp = document.createElement('canvas');
                        layerTemp.width = newWidth;
                        layerTemp.height = newHeight;
                        const ltCtx = layerTemp.getContext('2d');
                        ltCtx.imageSmoothingEnabled = false;
                        ltCtx.drawImage(layer.canvas, 0, 0, newWidth, newHeight);
                        
                        layer.canvas.width = newWidth;
                        layer.canvas.height = newHeight;
                        layer.width = newWidth;
                        layer.height = newHeight;
                        layer.ctx = layer.canvas.getContext('2d', { willReadFrequently: true });
                        layer.ctx.imageSmoothingEnabled = false;
                        layer.ctx.drawImage(layerTemp, 0, 0);
                    });
                    
                    this.gridWidth = newWidth;
                    this.gridHeight = newHeight;
                } else {
                    // Scale up (original logic)
                    this.gridWidth = Math.round(this.gridWidth * factor);
                    this.gridHeight = Math.round(this.gridHeight * factor);
                    this.layerManager.scaleAll(factor);
                }
                
                this.layerManager.width = this.gridWidth;
                this.layerManager.height = this.gridHeight;
                this.setupCanvas();
                this.saveState();
                this.render();
                document.getElementById('resizeModal').classList.remove('active');
            }
        }
    }

    executeExport() {
        const format = document.querySelector('.format-btn.active')?.dataset.format || 'png';
        const activeScale = document.querySelector('.scale-btn.active');
        const customScale = document.getElementById('customScale').value;
        const scale = customScale ? parseInt(customScale) : (activeScale ? parseInt(activeScale.dataset.scale) : 1);
        const withGrid = document.getElementById('exportWithGrid').checked;
        const transparent = document.getElementById('exportTransparent').checked;
        
        if (format === 'svg') {
            this.exportSVG(scale, withGrid, transparent);
        } else {
            this.exportRaster(format, scale, withGrid, transparent);
        }
        
        document.getElementById('exportModal').classList.remove('active');
    }

    exportRaster(format, scale, withGrid, transparent) {
        // Export at actual pixel dimensions (1 grid cell = 1 pixel), then scale
        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = this.gridWidth * scale;
        exportCanvas.height = this.gridHeight * scale;
        const exportCtx = exportCanvas.getContext('2d');
        exportCtx.imageSmoothingEnabled = false;

        if (!transparent && format === 'jpg') {
            exportCtx.fillStyle = 'white';
            exportCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
        }

        // Draw each layer pixel by pixel at the scaled size
        this.layerManager.layers.forEach(layer => {
            if (!layer.visible) return;
            exportCtx.globalAlpha = layer.opacity;
            for (let y = 0; y < layer.height; y++) {
                for (let x = 0; x < layer.width; x++) {
                    const color = layer.getPixel(x, y);
                    if (color && color !== 'transparent') {
                        exportCtx.fillStyle = color;
                        exportCtx.fillRect(x * scale, y * scale, scale, scale);
                    }
                }
            }
            exportCtx.globalAlpha = 1.0;
        });

        if (withGrid) {
            exportCtx.strokeStyle = this.gridColor;
            exportCtx.lineWidth = Math.max(1, scale * 0.05); // Scale grid line width appropriately
            for (let x = 0; x <= this.gridWidth; x++) {
                exportCtx.beginPath();
                exportCtx.moveTo(x * scale, 0);
                exportCtx.lineTo(x * scale, exportCanvas.height);
                exportCtx.stroke();
            }
            for (let y = 0; y <= this.gridHeight; y++) {
                exportCtx.beginPath();
                exportCtx.moveTo(0, y * scale);
                exportCtx.lineTo(exportCanvas.width, y * scale);
                exportCtx.stroke();
            }
        }

        const mimeType = format === 'png' ? 'image/png' : 'image/jpeg';
        exportCanvas.toBlob((blob) => {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `pixelart-${Date.now()}.${format}`;
            a.click();
            URL.revokeObjectURL(url);
        }, mimeType);
    }

    exportSVG(scale, withGrid, transparent) {
        // Export at actual pixel dimensions (1 grid cell = 1 pixel), then scale
        let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${this.gridWidth * scale}" height="${this.gridHeight * scale}">`;
        
        if (!transparent) {
            svg += `<rect width="100%" height="100%" fill="white"/>`;
        }

        this.layerManager.layers.forEach(layer => {
            if (!layer.visible) return;
            for (let y = 0; y < layer.height; y++) {
                for (let x = 0; x < layer.width; x++) {
                    const color = layer.getPixel(x, y);
                    if (color && color !== 'transparent') {
                        svg += `<rect x="${x * scale}" y="${y * scale}" width="${scale}" height="${scale}" fill="${color}" opacity="${layer.opacity}"/>`;
                    }
                }
            }
        });

        if (withGrid) {
            const gridLineWidth = Math.max(1, scale * 0.05);
            for (let x = 0; x <= this.gridWidth; x++) {
                svg += `<line x1="${x * scale}" y1="0" x2="${x * scale}" y2="${this.gridHeight * scale}" stroke="${this.gridColor}" stroke-width="${gridLineWidth}"/>`;
            }
            for (let y = 0; y <= this.gridHeight; y++) {
                svg += `<line x1="0" y1="${y * scale}" x2="${this.gridWidth * scale}" y2="${y * scale}" stroke="${this.gridColor}" stroke-width="${gridLineWidth}"/>`;
            }
        }

        svg += '</svg>';

        const blob = new Blob([svg], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `pixelart-${Date.now()}.svg`;
        a.click();
        URL.revokeObjectURL(url);
    }

    async clearCanvas() {
        const confirmed = await this.showConfirm('Clear Canvas', 'Clear the entire canvas? This cannot be undone.');
        if (confirmed) {
            this.layerManager.getActiveLayer().clear();
            this.saveState();
            this.render();
        }
    }

    async newProject() {
        const confirmed = await this.showConfirm('New Project', 'Create a new project? Current work will be lost.');
        if (confirmed) {
            // Show canvas size modal for new project
            document.getElementById('canvasSizeModal').classList.add('active');
        }
    }

    saveProject() {
        const data = {
            version: '2.0',
            width: this.gridWidth,
            height: this.gridHeight,
            layers: this.layerManager.layers.map(layer => ({
                name: layer.name,
                opacity: layer.opacity,
                visible: layer.visible,
                locked: layer.locked,
                imageData: layer.canvas.toDataURL()
            }))
        };

        const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `pixelart-${Date.now()}.pix`;
        a.click();
        URL.revokeObjectURL(url);
        this.toggleMenu();
    }

    loadProject(file) {
        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const data = JSON.parse(e.target.result);
                const confirmed = await this.showConfirm('Load Project', 'Load project? Current work will be lost.');
                if (confirmed) {
                    this.gridWidth = data.width;
                    this.gridHeight = data.height;
                    this.layerManager = new LayerManager(data.width, data.height);
                    this.layerManager.layers = [];
                    
                    for (const layerData of data.layers) {
                        const layer = new Layer(data.width, data.height, layerData.name);
                        layer.opacity = layerData.opacity;
                        layer.visible = layerData.visible;
                        layer.locked = layerData.locked;
                        
                        const img = new Image();
                        await new Promise(resolve => {
                            img.onload = () => {
                                layer.ctx.drawImage(img, 0, 0);
                                resolve();
                            };
                            img.src = layerData.imageData;
                        });
                        
                        this.layerManager.layers.push(layer);
                    }
                    
                    this.layerManager.activeLayerIndex = 0;
                    this.setupCanvas();
                    this.renderLayersPanel();
                    this.historyManager.clear();
                    this.saveState();
                    this.render();
                }
            } catch (error) {
                alert('Error loading project file.');
            }
        };
        reader.readAsText(file);
        document.getElementById('pixFileInput').value = '';
    }

    saveState() {
        const state = this.layerManager.layers.map(layer => layer.clone());
        this.historyManager.push(state);
    }

    undo() {
        const state = this.historyManager.undo();
        if (state) {
            this.layerManager.layers = state.map(layer => layer.clone());
            this.renderLayersPanel();
            this.render();
        }
    }

    redo() {
        const state = this.historyManager.redo();
        if (state) {
            this.layerManager.layers = state.map(layer => layer.clone());
            this.renderLayersPanel();
            this.render();
        }
    }

    requestRender() {
        if (!this.renderRequested) {
            this.renderRequested = true;
            requestAnimationFrame(() => {
                this.render();
                this.renderRequested = false;
            });
        }
    }

    render() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Optimized layer rendering - draw layer canvas directly
        this.layerManager.layers.forEach(layer => {
            if (!layer.visible) return;
            this.ctx.globalAlpha = layer.opacity;
            
            // Draw layer canvas directly (much faster than pixel-by-pixel)
            this.ctx.drawImage(
                layer.canvas, 
                0, 0, layer.width, layer.height,
                0, 0, layer.width * this.pixelSize, layer.height * this.pixelSize
            );
            
            this.ctx.globalAlpha = 1.0;
        });
        
        if (this.showGrid) {
            this.ctx.strokeStyle = this.gridColor;
            this.ctx.lineWidth = 1;
            for (let x = 0; x <= this.gridWidth; x++) {
                this.ctx.beginPath();
                this.ctx.moveTo(x * this.pixelSize, 0);
                this.ctx.lineTo(x * this.pixelSize, this.canvas.height);
                this.ctx.stroke();
            }
            for (let y = 0; y <= this.gridHeight; y++) {
                this.ctx.beginPath();
                this.ctx.moveTo(0, y * this.pixelSize);
                this.ctx.lineTo(this.canvas.width, y * this.pixelSize);
                this.ctx.stroke();
            }
        }

        if (this.selection.active && this.selection.width > 0 && this.selection.height > 0) {
            this.ctx.strokeStyle = '#2563eb';
            this.ctx.lineWidth = 2;
            this.ctx.setLineDash([5, 5]);
            this.ctx.strokeRect(
                this.selection.x * this.pixelSize,
                this.selection.y * this.pixelSize,
                this.selection.width * this.pixelSize,
                this.selection.height * this.pixelSize
            );
            this.ctx.setLineDash([]);
        }
    }

    renderLayersPanel() {
        const layersLists = [
            document.getElementById('layersList'),
            document.getElementById('layersListMobile')
        ];
        
        layersLists.forEach(layersList => {
            if (!layersList) return;
            
            layersList.innerHTML = '';
            
            [...this.layerManager.layers].reverse().forEach((layer, index) => {
                const actualIndex = this.layerManager.layers.length - 1 - index;
            const isActive = actualIndex === this.layerManager.activeLayerIndex;
            
            const layerItem = document.createElement('div');
            layerItem.className = `layer-item ${isActive ? 'active' : ''}`;
            
            layerItem.innerHTML = `
                <div class="layer-header">
                    <span class="layer-name" data-index="${actualIndex}">${layer.name}</span>
                    <div class="layer-controls">
                        <button class="layer-btn ${layer.visible ? 'active' : ''}" data-action="visibility" data-index="${actualIndex}" title="Toggle Visibility">
                            <i class="fas fa-eye${layer.visible ? '' : '-slash'}"></i>
                        </button>
                        <button class="layer-btn ${layer.locked ? 'active' : ''}" data-action="lock" data-index="${actualIndex}" title="Toggle Lock">
                            <i class="fas fa-lock${layer.locked ? '' : '-open'}"></i>
                        </button>
                        <button class="layer-btn delete" data-action="delete" data-index="${actualIndex}" title="Delete Layer">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
                <div class="layer-opacity">
                    <span class="layer-opacity-label">Opacity</span>
                    <input type="range" class="layer-opacity-slider" min="0" max="100" value="${layer.opacity * 100}" data-index="${actualIndex}">
                    <span class="layer-opacity-value">${Math.round(layer.opacity * 100)}%</span>
                </div>
            `;
            
            layerItem.querySelector('.layer-name').addEventListener('dblclick', (e) => {
                const span = e.target;
                const input = document.createElement('input');
                input.type = 'text';
                input.className = 'layer-name-input';
                input.value = layer.name;
                span.replaceWith(input);
                input.focus();
                input.select();
                
                input.addEventListener('blur', () => {
                    layer.name = input.value || 'Layer';
                    this.renderLayersPanel();
                });
                
                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') input.blur();
                });
            });
            
            layerItem.addEventListener('click', (e) => {
                if (!e.target.closest('.layer-controls') && !e.target.closest('.layer-opacity-slider')) {
                    this.layerManager.activeLayerIndex = actualIndex;
                    this.renderLayersPanel();
                }
            });
            
            layerItem.querySelectorAll('.layer-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const action = btn.dataset.action;
                    const idx = parseInt(btn.dataset.index);
                    
                    if (action === 'visibility') {
                        this.layerManager.layers[idx].visible = !this.layerManager.layers[idx].visible;
                        this.renderLayersPanel();
                        this.render();
                    } else if (action === 'lock') {
                        this.layerManager.layers[idx].locked = !this.layerManager.layers[idx].locked;
                        this.renderLayersPanel();
                    } else if (action === 'delete') {
                        if (this.layerManager.deleteLayer(idx)) {
                            this.renderLayersPanel();
                            this.saveState();
                            this.render();
                        }
                    }
                });
            });
            
            const opacitySlider = layerItem.querySelector('.layer-opacity-slider');
            opacitySlider.addEventListener('input', (e) => {
                const idx = parseInt(e.target.dataset.index);
                const value = parseInt(e.target.value);
                this.layerManager.layers[idx].opacity = value / 100;
                layerItem.querySelector('.layer-opacity-value').textContent = `${value}%`;
                this.render();
            });
            
            opacitySlider.addEventListener('change', () => {
                this.saveState();
            });
            
            layersList.appendChild(layerItem);
            });
        });
    }

    saveToLocalStorage() {
        try {
            const data = {
                width: this.gridWidth,
                height: this.gridHeight,
                layers: this.layerManager.layers.map(layer => ({
                    name: layer.name,
                    opacity: layer.opacity,
                    visible: layer.visible,
                    locked: layer.locked,
                    imageData: layer.canvas.toDataURL()
                }))
            };
            localStorage.setItem('pixelartie-autosave', JSON.stringify(data));
        } catch (e) {
            console.warn('LocalStorage save failed:', e);
        }
    }

    async loadFromLocalStorage() {
        try {
            const saved = localStorage.getItem('pixelartie-autosave');
            if (saved) {
                const data = JSON.parse(saved);
                const confirmed = await this.showConfirm('Restore Session', 'Found auto-saved work. Restore it?');
                if (confirmed) {
                    this.gridWidth = data.width;
                    this.gridHeight = data.height;
                    this.layerManager = new LayerManager(data.width, data.height);
                    this.layerManager.layers = [];
                    
                    for (const layerData of data.layers) {
                        const layer = new Layer(data.width, data.height, layerData.name);
                        layer.opacity = layerData.opacity;
                        layer.visible = layerData.visible;
                        layer.locked = layerData.locked;
                        
                        const img = new Image();
                        await new Promise(resolve => {
                            img.onload = () => {
                                layer.ctx.drawImage(img, 0, 0);
                                resolve();
                            };
                            img.src = layerData.imageData;
                        });
                        
                        this.layerManager.layers.push(layer);
                    }
                    
                    this.layerManager.activeLayerIndex = 0;
                    this.setupCanvas();
                    this.renderLayersPanel();
                    this.render();
                }
            }
        } catch (e) {
            console.warn('LocalStorage load failed:', e);
        }
    }

    savePaletteToLocalStorage() {
        try {
            const colors = Array.from(document.querySelectorAll('.palette-color:not(.add-color)'))
                .map(el => el.dataset.color);
            localStorage.setItem('pixelartie-palette', JSON.stringify(colors));
        } catch (e) {
            console.warn('Palette save failed:', e);
        }
    }

    startAutoSave() {
        // Auto-save every 30 seconds, debounced
        setInterval(() => {
            if (!this.isDrawing) {
                this.saveToLocalStorage();
            }
        }, 30000);
    }

    showConfirm(title, message) {
        return new Promise((resolve) => {
            const modal = document.getElementById('confirmModal');
            document.getElementById('confirmTitle').textContent = title;
            document.getElementById('confirmMessage').textContent = message;
            modal.classList.add('active');
            
            this.confirmResolve = resolve;
        });
    }

    closeConfirmModal(result) {
        document.getElementById('confirmModal').classList.remove('active');
        if (this.confirmResolve) {
            this.confirmResolve(result);
            this.confirmResolve = null;
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.pixelArtie = new PixelArtie();
});
