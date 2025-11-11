// ===================================
// PIXEL ARTIE - MAIN APPLICATION
// ===================================

class PixelArtie {
    constructor() {
        this.canvas = document.getElementById('pixelCanvas');
        this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
        this.gridWidth = 32;
        this.gridHeight = 32;
        this.pixelSize = 15;
        this.zoom = 1;
        
        this.currentColor = '#2563eb';
        this.currentTool = 'brush';
        this.isDrawing = false;
        this.showGrid = true;
        this.symmetryMode = false;
        this.isPanning = false;
        this.panStartX = 0;
        this.panStartY = 0;
        
        this.history = [];
        this.historyStep = -1;
        this.maxHistory = 50;
        
        this.pixels = [];
        
        this.init();
    }

    init() {
        this.initializePixels();
        this.setupCanvas();
        this.setupEventListeners();
        this.setupKeyboardShortcuts();
        
        // Save initial state to history
        this.history.push(JSON.parse(JSON.stringify(this.pixels)));
        this.historyStep = 0;
        
        this.loadAutoSave();
        this.render();
    }

    initializePixels() {
        this.pixels = Array(this.gridHeight).fill(null).map(() => 
            Array(this.gridWidth).fill(null).map(() => ({ color: 'transparent' }))
        );
    }

    setupCanvas() {
        const totalWidth = this.gridWidth * this.pixelSize;
        const totalHeight = this.gridHeight * this.pixelSize;
        
        this.canvas.width = totalWidth;
        this.canvas.height = totalHeight;
        this.canvas.style.width = `${totalWidth * this.zoom}px`;
        this.canvas.style.height = `${totalHeight * this.zoom}px`;
        
        this.updateCanvasInfo();
    }

    updateCanvasInfo() {
        document.getElementById('canvasSize').textContent = `${this.gridWidth}×${this.gridHeight}`;
        document.getElementById('zoomLevel').textContent = `${Math.round(this.zoom * 100)}%`;
    }

    setupEventListeners() {
        // Canvas drawing
        this.canvas.addEventListener('mousedown', (e) => this.startDrawing(e));
        this.canvas.addEventListener('mousemove', (e) => this.draw(e));
        this.canvas.addEventListener('mouseup', () => this.stopDrawing());
        this.canvas.addEventListener('mouseleave', () => this.stopDrawing());
        
        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.startDrawing(e.touches[0]);
        });
        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            this.draw(e.touches[0]);
        });
        this.canvas.addEventListener('touchend', () => this.stopDrawing());

        // Tools
        document.querySelectorAll('.tool-btn').forEach(btn => {
            btn.addEventListener('click', () => this.selectTool(btn.dataset.tool));
        });

        // Actions
        document.getElementById('undoBtn').addEventListener('click', () => this.undo());
        document.getElementById('redoBtn').addEventListener('click', () => this.redo());
        document.getElementById('clearBtn').addEventListener('click', () => this.clearCanvas());
        document.getElementById('toggleGridBtn').addEventListener('click', () => this.toggleGrid());
        document.getElementById('zoomInBtn').addEventListener('click', () => this.zoomIn());
        document.getElementById('zoomOutBtn').addEventListener('click', () => this.zoomOut());
        document.getElementById('symmetryBtn').addEventListener('click', () => this.toggleSymmetry());

        // Dropdowns
        document.getElementById('mainMenuBtn').addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleDropdown('mainMenu');
        });

        // Close dropdowns when clicking outside
        document.addEventListener('click', () => {
            document.querySelectorAll('.dropdown-menu').forEach(menu => {
                menu.classList.remove('active');
            });
        });

        // File menu items
        document.getElementById('newProjectBtn').addEventListener('click', () => this.newProject());
        document.getElementById('saveProjectBtn').addEventListener('click', () => this.saveProject());
        document.getElementById('loadProjectBtn').addEventListener('click', () => this.loadProject());
        
        // Canvas size buttons (desktop and mobile)
        document.getElementById('canvasSizeBtn').addEventListener('click', () => this.openCanvasSizeModal());
        document.getElementById('canvasSizeBtnMobile').addEventListener('click', () => this.openCanvasSizeModal());

        // Export menu items
        document.getElementById('exportPNG').addEventListener('click', () => {
            this.openExportModal('png');
        });
        document.getElementById('exportJPG').addEventListener('click', () => {
            this.openExportModal('jpg');
        });
        document.getElementById('exportSVG').addEventListener('click', () => {
            this.openExportModal('svg');
        });

        // Color controls
        document.getElementById('colorPicker').addEventListener('input', (e) => {
            this.setColor(e.target.value);
        });
        document.getElementById('colorInput').addEventListener('change', (e) => {
            if (/^#[0-9A-F]{6}$/i.test(e.target.value)) {
                this.setColor(e.target.value);
            }
        });

        // Mobile color controls (if present)
        const mobilePicker = document.getElementById('mobileColorPicker');
        const mobileInput = document.getElementById('mobileColorInput');
        if (mobilePicker) {
            mobilePicker.addEventListener('input', (e) => this.setColor(e.target.value));
        }
        if (mobileInput) {
            mobileInput.addEventListener('change', (e) => {
                if (/^#[0-9A-F]{6}$/i.test(e.target.value)) this.setColor(e.target.value);
            });
        }

        // Mobile palette colors
        document.querySelectorAll('.mobile-palette-color').forEach(colorDiv => {
            colorDiv.addEventListener('click', () => {
                this.setColor(colorDiv.dataset.color);
            });
        });

        // Palette colors
        document.querySelectorAll('.palette-color').forEach(colorDiv => {
            if (!colorDiv.classList.contains('add-color')) {
                colorDiv.addEventListener('click', () => {
                    this.setColor(colorDiv.dataset.color);
                });
                colorDiv.addEventListener('contextmenu', (e) => {
                    e.preventDefault();
                    // Use modal confirm instead of browser confirm
                    this.showConfirm('Remove this color from palette?').then(confirmed => {
                        if (confirmed) {
                            colorDiv.remove();
                            this.savePalette();
                        }
                    });
                });
            }
        });

        document.getElementById('addColorBtn').addEventListener('click', () => {
            this.addColorToPalette(this.currentColor);
        });

        // Canvas size modal
        document.getElementById('closeCanvasSizeModal').addEventListener('click', () => {
            this.closeModal('canvasSizeModal');
        });

        document.querySelectorAll('.size-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const size = parseInt(btn.dataset.size);
                this.setCanvasSize(size, size);
                this.updateSizeButtons(btn);
            });
        });

        document.getElementById('setCustomSize').addEventListener('click', () => {
            const width = parseInt(document.getElementById('customWidth').value);
            const height = parseInt(document.getElementById('customHeight').value);
            if (width >= 4 && width <= 4096 && height >= 4 && height <= 4096) {
                this.setCanvasSize(width, height);
                this.updateSizeButtons(null);
                this.closeModal('canvasSizeModal');
            } else {
                alert('Please enter valid dimensions (4-4096)');
            }
        });

        // Export modal
        document.getElementById('closeExportModal').addEventListener('click', () => {
            this.closeModal('exportModal');
        });

        document.querySelectorAll('.scale-preset').forEach(btn => {
            btn.addEventListener('click', () => {
                const scale = parseInt(btn.dataset.scale);
                document.getElementById('exportScale').value = scale;
                document.querySelectorAll('.scale-preset').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });

        // File input for loading .pix files
        document.getElementById('pixFileInput').addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                this.loadPixFile(file);
            }
        });

        // Auto-save every 30 seconds
        setInterval(() => this.autoSave(), 30000);
    }

    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            if (e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') return;

            const key = e.key.toLowerCase();
            
            if (e.ctrlKey || e.metaKey) {
                switch(key) {
                    case 'z': 
                        e.preventDefault(); 
                        this.undo(); 
                        break;
                    case 'y': 
                        e.preventDefault(); 
                        this.redo(); 
                        break;
                    case 's': 
                        e.preventDefault(); 
                        this.saveProject(); 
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
                case 'g': this.toggleGrid(); break;
                case '+': case '=': this.zoomIn(); break;
                case '-': case '_': this.zoomOut(); break;
            }
        });
    }

    toggleDropdown(menuId) {
        const menu = document.getElementById(menuId);
        const isActive = menu.classList.contains('active');
        
        document.querySelectorAll('.dropdown-menu').forEach(m => {
            m.classList.remove('active');
        });
        
        if (!isActive) {
            menu.classList.add('active');
        }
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

    startDrawing(e) {
        // Handle pan start separately
        if (this.currentTool === 'pan') {
            this.isPanning = true;
            this.panStartX = e.clientX;
            this.panStartY = e.clientY;
            this.canvas.style.cursor = 'grabbing';
            return;
        }

        // For fill tool, perform the fill immediately (single action)
        if (this.currentTool === 'fill') {
            const pos = this.getMousePos(e);
            if (pos.x >= 0 && pos.x < this.gridWidth && pos.y >= 0 && pos.y < this.gridHeight) {
                this.saveState();
                this.floodFill(pos.x, pos.y, this.currentColor);
                this.render();
            }
            return;
        }

        this.isDrawing = true;
        this.draw(e);
    }

    draw(e) {
        // Pan behavior: scroll the canvas wrapper
        if (this.currentTool === 'pan' && this.isPanning) {
            const deltaX = e.clientX - this.panStartX;
            const deltaY = e.clientY - this.panStartY;
            
            // Find the scrollable container (.canvas-area)
            const canvasArea = document.querySelector('.canvas-area');
            if (canvasArea) {
                canvasArea.scrollLeft -= deltaX;
                canvasArea.scrollTop -= deltaY;
            }
            
            this.panStartX = e.clientX;
            this.panStartY = e.clientY;
            return;
        }

        if (!this.isDrawing && this.currentTool !== 'eyedropper') return;

        const pos = this.getMousePos(e);
        if (!pos) return;

        if (pos.x < 0 || pos.x >= this.gridWidth || pos.y < 0 || pos.y >= this.gridHeight) {
            return;
        }

        if (this.currentTool === 'eyedropper') {
            const color = this.pixels[pos.y][pos.x].color;
            if (color !== 'transparent') {
                this.setColor(color);
                this.selectTool('brush');
            }
            return;
        }

        if (this.isDrawing) {
            if (this.currentTool === 'brush') {
                this.setPixel(pos.x, pos.y, this.currentColor);
                this.saveState(); // Save after each pixel change
            } else if (this.currentTool === 'eraser') {
                this.setPixel(pos.x, pos.y, 'transparent');
                this.saveState(); // Save after each pixel change
            }

            this.render();
        }
    }

    setPixel(x, y, color) {
        if (x < 0 || x >= this.gridWidth || y < 0 || y >= this.gridHeight) return;
        
        this.pixels[y][x].color = color;
        
        if (this.symmetryMode) {
            const mirrorX = this.gridWidth - 1 - x;
            if (mirrorX >= 0 && mirrorX < this.gridWidth) {
                this.pixels[y][mirrorX].color = color;
            }
        }
    }

    floodFill(x, y, newColor) {
        const targetColor = this.pixels[y][x].color;
        if (targetColor === newColor) return;
        
        const stack = [[x, y]];
        const visited = new Set();
        
        while (stack.length > 0) {
            const [cx, cy] = stack.pop();
            const key = `${cx},${cy}`;
            
            if (visited.has(key)) continue;
            if (cx < 0 || cx >= this.gridWidth || cy < 0 || cy >= this.gridHeight) continue;
            if (this.pixels[cy][cx].color !== targetColor) continue;
            
            visited.add(key);
            this.pixels[cy][cx].color = newColor;
            
            stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
        }
    }

    stopDrawing() {
        this.isDrawing = false;
        if (this.isPanning) {
            this.isPanning = false;
            if (this.currentTool === 'pan') this.canvas.style.cursor = 'grab';
        }
    }

    selectTool(tool) {
        this.currentTool = tool;

        document.querySelectorAll('.tool-btn').forEach(btn => {
            btn.classList.remove('active');
        });

        const activeBtn = document.querySelector(`[data-tool="${tool}"]`);
        if (activeBtn) {
            activeBtn.classList.add('active');
        }

        // Update cursor for pan tool
        if (tool === 'pan') {
            this.canvas.style.cursor = 'grab';
        } else {
            this.canvas.style.cursor = 'crosshair';
        }
    }

    setColor(color) {
        this.currentColor = color;
        const picker = document.getElementById('colorPicker');
        const input = document.getElementById('colorInput');
        if (picker) picker.value = color;
        if (input) input.value = color;
        const mobilePicker = document.getElementById('mobileColorPicker');
        const mobileInput = document.getElementById('mobileColorInput');
        if (mobilePicker) mobilePicker.value = color;
        if (mobileInput) mobileInput.value = color;
    }

    addColorToPalette(color) {
        const palette = document.getElementById('colorPalette');
        const addBtn = document.getElementById('addColorBtn');
        
        const colorDiv = document.createElement('div');
        colorDiv.className = 'palette-color';
        colorDiv.dataset.color = color;
        colorDiv.style.backgroundColor = color;
        colorDiv.title = color;
        
        colorDiv.addEventListener('click', () => {
            this.setColor(color);
        });
        
        colorDiv.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            this.showConfirm('Remove this color from palette?').then(confirmed => {
                if (confirmed) {
                    colorDiv.remove();
                    this.savePalette();
                }
            });
        });
        
        palette.insertBefore(colorDiv, addBtn);
        this.savePalette();
    }

    savePalette() {
        const colors = [];
        document.querySelectorAll('.palette-color:not(.add-color)').forEach(div => {
            colors.push(div.dataset.color);
        });
        localStorage.setItem('pixelartie-palette', JSON.stringify(colors));
    }

    render() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        for (let y = 0; y < this.gridHeight; y++) {
            for (let x = 0; x < this.gridWidth; x++) {
                const pixel = this.pixels[y][x];
                if (pixel.color !== 'transparent') {
                    this.ctx.fillStyle = pixel.color;
                    this.ctx.fillRect(
                        x * this.pixelSize,
                        y * this.pixelSize,
                        this.pixelSize,
                        this.pixelSize
                    );
                }
            }
        }
        
        if (this.showGrid) {
            this.ctx.strokeStyle = '#e0e0e0';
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
    }

    clearCanvas() {
        this.showConfirm('Clear the entire canvas?').then(confirmed => {
            if (confirmed) {
                this.saveState();
                this.initializePixels();
                this.render();
            }
        });
    }

    toggleGrid() {
        this.showGrid = !this.showGrid;
        const btn = document.getElementById('toggleGridBtn');
        btn.style.background = this.showGrid ? 'var(--success)' : '';
        btn.style.color = this.showGrid ? 'white' : '';
        this.render();
    }

    toggleSymmetry() {
        this.symmetryMode = !this.symmetryMode;
        const btn = document.getElementById('symmetryBtn');
        btn.style.background = this.symmetryMode ? 'var(--primary)' : '';
        btn.style.color = this.symmetryMode ? 'white' : '';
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

    openCanvasSizeModal() {
        document.getElementById('canvasSizeModal').classList.add('active');
        document.getElementById('customWidth').value = this.gridWidth;
        document.getElementById('customHeight').value = this.gridHeight;
    }

    setCanvasSize(width, height) {
        this.showConfirm(`Change canvas size to ${width}×${height}? Current work will be lost.`).then(confirmed => {
            if (!confirmed) return;
            this.saveState();
            this.gridWidth = width;
            this.gridHeight = height;
            
            if (width > 256 || height > 256) {
                this.pixelSize = 2;
            } else if (width > 128 || height > 128) {
                this.pixelSize = 4;
            } else if (width > 64 || height > 64) {
                this.pixelSize = 8;
            } else {
                this.pixelSize = 15;
            }
            
            this.initializePixels();
            this.setupCanvas();
            this.render();
        });
    }

    updateSizeButtons(activeBtn) {
        document.querySelectorAll('.size-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        if (activeBtn) {
            activeBtn.classList.add('active');
        }
    }

    saveState() {
        // Keep only history up to the current step
        this.history = this.history.slice(0, this.historyStep + 1);
        const snapshot = JSON.parse(JSON.stringify(this.pixels));

        // Avoid pushing duplicate consecutive states
        const last = this.history.length ? this.history[this.history.length - 1] : null;
        if (last && JSON.stringify(last) === JSON.stringify(snapshot)) {
            // No change, don't push
            return;
        }

        this.history.push(snapshot);

        // Enforce max history size
        if (this.history.length > this.maxHistory) {
            // drop the oldest and keep historyStep pointing to latest
            this.history.shift();
        }

        // Ensure historyStep points to the last entry
        this.historyStep = this.history.length - 1;
    }

    undo() {
        if (this.historyStep > 0) {
            this.historyStep--;
            this.pixels = JSON.parse(JSON.stringify(this.history[this.historyStep]));
            this.render();
        }
    }

    redo() {
        if (this.historyStep < this.history.length - 1) {
            this.historyStep++;
            this.pixels = JSON.parse(JSON.stringify(this.history[this.historyStep]));
            this.render();
        }
    }

    openExportModal(format) {
        this.exportFormat = format;
        document.getElementById('exportModal').classList.add('active');
        
        const exportBtn = document.createElement('button');
        exportBtn.className = 'modal-btn';
        exportBtn.textContent = `Export as ${format.toUpperCase()}`;
        exportBtn.onclick = () => {
            this.exportImage(format);
            this.closeModal('exportModal');
        };
        
        const modalBody = document.querySelector('#exportModal .modal-body');
        const existingBtn = modalBody.querySelector('.modal-btn');
        if (existingBtn) {
            existingBtn.remove();
        }
        modalBody.appendChild(exportBtn);
    }

    exportImage(format) {
        const scale = parseInt(document.getElementById('exportScale').value) || 1;
        const withGrid = document.getElementById('exportWithGrid').checked;
        const transparent = document.getElementById('exportTransparent').checked;
        
        if (format === 'svg') {
            this.exportSVG(scale, withGrid);
            return;
        }
        
        const exportCanvas = document.createElement('canvas');
        const exportCtx = exportCanvas.getContext('2d');
        
        exportCanvas.width = this.gridWidth * scale;
        exportCanvas.height = this.gridHeight * scale;
        
        if (!transparent || format === 'jpg') {
            exportCtx.fillStyle = 'white';
            exportCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
        }
        
        for (let y = 0; y < this.gridHeight; y++) {
            for (let x = 0; x < this.gridWidth; x++) {
                const pixel = this.pixels[y][x];
                if (pixel.color !== 'transparent') {
                    exportCtx.fillStyle = pixel.color;
                    exportCtx.fillRect(x * scale, y * scale, scale, scale);
                }
            }
        }
        
        if (withGrid) {
            exportCtx.strokeStyle = '#cccccc';
            exportCtx.lineWidth = 1;
            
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

    exportSVG(scale, withGrid) {
        let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${this.gridWidth * scale}" height="${this.gridHeight * scale}">`;
        
        for (let y = 0; y < this.gridHeight; y++) {
            for (let x = 0; x < this.gridWidth; x++) {
                const pixel = this.pixels[y][x];
                if (pixel.color !== 'transparent') {
                    svg += `<rect x="${x * scale}" y="${y * scale}" width="${scale}" height="${scale}" fill="${pixel.color}"/>`;
                }
            }
        }
        
        if (withGrid) {
            for (let x = 0; x <= this.gridWidth; x++) {
                svg += `<line x1="${x * scale}" y1="0" x2="${x * scale}" y2="${this.gridHeight * scale}" stroke="#cccccc" stroke-width="1"/>`;
            }
            for (let y = 0; y <= this.gridHeight; y++) {
                svg += `<line x1="0" y1="${y * scale}" x2="${this.gridWidth * scale}" y2="${y * scale}" stroke="#cccccc" stroke-width="1"/>`;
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

    saveProject() {
        const projectData = {
            version: '1.0',
            pixels: this.pixels,
            gridWidth: this.gridWidth,
            gridHeight: this.gridHeight,
            timestamp: Date.now()
        };
        
        const blob = new Blob([JSON.stringify(projectData)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `pixelart-${Date.now()}.pix`;
        a.click();
        URL.revokeObjectURL(url);
    }

    loadProject() {
        document.getElementById('pixFileInput').click();
    }

    loadPixFile(file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);
                
                if (data.version && data.pixels && data.gridWidth && data.gridHeight) {
                    this.pixels = data.pixels;
                    this.gridWidth = data.gridWidth;
                    this.gridHeight = data.gridHeight;
                    this.setupCanvas();
                    this.render();
                } else {
                    alert('Invalid .pix file format');
                }
            } catch (error) {
                alert('Error loading file: ' + error.message);
            }
        };
        reader.readAsText(file);
    }

    newProject() {
        this.showConfirm('Start a new project? Current work will be lost unless saved.').then(confirmed => {
            if (confirmed) {
                this.initializePixels();
                this.render();
            }
        });
    }

    autoSave() {
        const state = {
            pixels: this.pixels,
            gridWidth: this.gridWidth,
            gridHeight: this.gridHeight,
            timestamp: Date.now()
        };
        localStorage.setItem('pixelartie-autosave', JSON.stringify(state));
    }

    loadAutoSave() {
        const saved = localStorage.getItem('pixelartie-autosave');
        if (saved) {
            const state = JSON.parse(saved);
            this.showConfirm('Found auto-saved work. Load it?').then(confirmed => {
                if (confirmed) {
                    this.pixels = state.pixels;
                    this.gridWidth = state.gridWidth;
                    this.gridHeight = state.gridHeight;
                    this.setupCanvas();
                    this.render();
                }
            });
        }
    }

    // Generic confirm modal that returns a Promise<boolean>
    showConfirm(message, title = 'Confirm') {
        return new Promise((resolve) => {
            const modal = document.getElementById('confirmModal');
            const msgEl = document.getElementById('confirmMessage');
            const titleEl = document.getElementById('confirmTitle');
            const okBtn = document.getElementById('confirmOk');
            const cancelBtn = document.getElementById('confirmCancel');
            const closeBtn = document.getElementById('confirmClose');

            if (!modal || !msgEl || !okBtn || !cancelBtn) {
                // Fallback to browser confirm if modal not present
                resolve(confirm(message));
                return;
            }

            msgEl.textContent = message;
            titleEl.textContent = title;
            modal.classList.add('active');

            const cleanup = () => {
                modal.classList.remove('active');
                okBtn.removeEventListener('click', onOk);
                cancelBtn.removeEventListener('click', onCancel);
                closeBtn && closeBtn.removeEventListener('click', onCancel);
            };

            const onOk = () => { cleanup(); resolve(true); };
            const onCancel = () => { cleanup(); resolve(false); };

            okBtn.addEventListener('click', onOk);
            cancelBtn.addEventListener('click', onCancel);
            if (closeBtn) closeBtn.addEventListener('click', onCancel);
        });
    }

    closeModal(modalId) {
        document.getElementById(modalId).classList.remove('active');
    }
}

// Initialize the app
document.addEventListener('DOMContentLoaded', () => {
    window.pixelArtie = new PixelArtie();
});
