/**
 * Trustable Training Tracker v6.6 - Complete Working Version
 */

const WorkshopTracker = {
    data: null,
    totalCards: 0,
    totalPlannedMinutes: 0,
    timerStartTime: null,
    timerElapsed: 0,
    timerInterval: null,
    timerRunning: false,
    workshopStarted: false,
    workshopStartTime: null,
    workshopEndTime: null,
    parkingLot: [],
    teams: [],
    votes: {},
    activityLog: [],
    cardTimers: {},
    speakerNotesWindow: null,
    lastClickedCardId: null,
    speakerNotesUpdateInterval: null,
    descriptionExpanded: false,
    burndownChart: null,
    breakTimerInterval: null,
    presentationMode: false,
    presentationCards: [],
    currentPresentationIndex: -1,
    blackScreenActive: false,
    whiteScreenActive: false,
    escStack: [],
    escHandlerId: 0,
    speakerNotesOpen: false,
    
    init(content) {
        this.data = content;
        this.loadParkingLot();
        this.loadTeams();
        this.loadVotes();
        this.render();
        this.attachEventListeners();
        this.loadProgress();
        const speakerNotesState = localStorage.getItem('speakerNotesOpen');
        if (speakerNotesState === 'true') {
            this.speakerNotesOpen = true;
        }
        this.loadTimerState();
        this.updateStats();
        this.updateSpeakerNotes();
        this.generateQRCode();
        this.renderObjectives();
    },

    render() {
        const workshop = this.data.workshop;
        document.getElementById('boardTitle').textContent = workshop.title;
        
        const presenterEl = document.getElementById('boardPresenter');
        if (workshop.presenter) {
            if (typeof workshop.presenter === 'object') {
                presenterEl.textContent = `${workshop.presenter.name} - ${workshop.presenter.jobTitle}`;
            } else {
                presenterEl.textContent = workshop.presenter;
            }
            presenterEl.style.display = 'block';
        } else {
            presenterEl.style.display = 'none';
        }
        
        const descriptionEl = document.getElementById('boardDescription');
        const toggleEl = document.getElementById('descriptionToggle');
        if (workshop.description) {
            descriptionEl.textContent = workshop.description;
            descriptionEl.style.display = 'block';
            if (workshop.description.length > 100) {
                toggleEl.style.display = 'inline-block';
            }
        } else {
            descriptionEl.style.display = 'none';
            toggleEl.style.display = 'none';
        }

        const swimLanes = document.getElementById('swimLanes');
        swimLanes.innerHTML = '';
        this.totalCards = 0;
        this.totalPlannedMinutes = 0;

        // Calculate max title width for consistent alignment
        const maxTitleWidth = this.calculateMaxTitleWidth();
        document.documentElement.style.setProperty('--lane-title-width', `${maxTitleWidth}px`);

        workshop.sessions.forEach((session, index) => {
            const lane = this.createLane(session, index + 1);
            lane.classList.add('collapsed'); // Start all sessions collapsed
            swimLanes.appendChild(lane);
            this.totalCards += session.cards.length;
            
            // Sum up card durations
            session.cards.forEach(card => {
                this.totalPlannedMinutes += this.parseDuration(card.duration);
            });
            
            // ✨ NEW: Add break time to total
            if (index < workshop.sessions.length - 1 && session.breakAfter) {
                this.totalPlannedMinutes += this.parseDuration(session.breakAfter.duration || '15 min');
                swimLanes.appendChild(this.createBreakIndicator(session.breakAfter));
            }
        });

        const parkingLane = this.createParkingLotLane();
        parkingLane.classList.add('collapsed');
        swimLanes.appendChild(parkingLane);
    },

    toggleDescription() {
        this.descriptionExpanded = !this.descriptionExpanded;
        const descriptionEl = document.getElementById('boardDescription');
        const toggleEl = document.getElementById('descriptionToggle');
        if (this.descriptionExpanded) {
            descriptionEl.classList.add('expanded');
            toggleEl.textContent = 'Show less';
        } else {
            descriptionEl.classList.remove('expanded');
            toggleEl.textContent = 'Show more...';
        }
    },

    toggleHeader() {
        const headerContent = document.getElementById('headerContent');
        const container = document.getElementById('boardContainer');
        const btn = document.getElementById('toggleHeaderBtn');
        
        const isHidden = headerContent.classList.toggle('hidden');
        container.classList.toggle('header-content-hidden', isHidden);
        
        // Update button tooltip and icon
        if (isHidden) {
            btn.textContent = '👁️‍🗨️'; // Eye with line (hidden state)
            btn.setAttribute('data-tooltip', 'Show Header Details');
        } else {
            btn.textContent = '👁️'; // Normal eye (visible state)
            btn.setAttribute('data-tooltip', 'Hide Header Details');
        }
        
        // Save state
        localStorage.setItem('headerContentVisible', !isHidden);
    },

    generateQRCode() {
        let qrLink = 'https://linkedin.com/in/your-profile';
        if (this.data.workshop.presenter && typeof this.data.workshop.presenter === 'object') {
            qrLink = this.data.workshop.presenter.link || qrLink;
        } else if (this.data.workshop.qrCodeLink) {
            qrLink = this.data.workshop.qrCodeLink;
        }
        const qrContainer = document.getElementById('qrcode');
        qrContainer.innerHTML = '';
        if (typeof QRCode !== 'undefined') {
            new QRCode(qrContainer, {
                text: qrLink,
                width: 100,
                height: 100,
                colorDark: "#000000",
                colorLight: "#ffffff",
                correctLevel: QRCode.CorrectLevel.M
            });
        }
    },

    openBurndown() {
        this.renderBurndownChart(); // ← CORRECT
        const overlay = document.getElementById('burndownOverlay');
        overlay.classList.add('visible');
        this.pushEscHandler('burndownOverlay', () => this.closeBurndown());
        
        // Add background click to close
        overlay.onclick = (e) => {
            if (e.target === overlay) {
                this.closeBurndown();
            }
        };
    },

    closeBurndown() {
        document.getElementById('burndownOverlay').classList.remove('visible');
        this.removeEscHandler('burndownOverlay');
    },

    renderBurndownChart() {
        const elapsedMinutes = Math.floor(this.timerElapsed / 60000);
        let remainingMinutes = 0;
        document.querySelectorAll('.column-todo .card, .column-inprogress .card').forEach(card => {
            const cardData = this.findCardData(card.dataset.cardId);
            if (cardData) remainingMinutes += this.parseDuration(cardData.duration);
        });

        document.getElementById('burndownPlanned').textContent = `${this.totalPlannedMinutes} min`;
        document.getElementById('burndownElapsed').textContent = `${elapsedMinutes} min`;
        document.getElementById('burndownRemaining').textContent = `${remainingMinutes} min`;

        const idealData = this.buildIdealBurndown();
        const actualData = this.buildActualBurndown();
        const ctx = document.getElementById('burndownChart').getContext('2d');
        
        if (this.burndownChart) this.burndownChart.destroy();

        this.burndownChart = new Chart(ctx, {
            type: 'line',
            data: {
                datasets: [{
                    label: 'Ideal Burndown',
                    data: idealData,
                    borderColor: '#95a5a6',
                    borderWidth: 3,
                    borderDash: [10, 5],
                    pointRadius: 0,
                    tension: 0,
                    fill: false
                }, {
                    label: 'Actual Progress',
                    data: actualData,
                    borderColor: '#3498db',
                    borderWidth: 4,
                    pointRadius: 5,
                    pointBackgroundColor: '#3498db',
                    tension: 0.1,
                    fill: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: {
                        type: 'linear',
                        title: { display: true, text: 'Workshop Time (minutes elapsed)' },
                        min: 0,
                        ticks: {
                            stepSize: 60,
                            callback: (v) => Math.floor(v/60) + 'h' + (v%60 > 0 ? v%60 : '')
                        }
                    },
                    y: {
                        title: { display: true, text: 'Remaining Planned Time (minutes)' },
                        min: 0,
                        ticks: {
                            stepSize: 60,
                            callback: (v) => Math.floor(v/60) + 'h' + (v%60 > 0 ? v%60 : '')
                        }
                    }
                }
            }
        });
    },

    buildIdealBurndown() {
        const idealData = [];
        let currentTime = 0;
        let remainingWork = this.totalPlannedMinutes;
        
        idealData.push({ x: 0, y: this.totalPlannedMinutes });
    
        this.data.workshop.sessions.forEach((session, idx) => {
            // Burn down cards in this session
            session.cards.forEach(card => {
                const cardDuration = this.parseDuration(card.duration);
                currentTime += cardDuration;
                remainingWork -= cardDuration;
                idealData.push({ x: currentTime, y: remainingWork });
            });
    
            // Add break plateau if exists
            if (idx < this.data.workshop.sessions.length - 1 && session.breakAfter) {
                const breakDuration = this.parseDuration(session.breakAfter.duration);
                const breakEnd = currentTime + breakDuration;
                
                // Plateau during break (time passes but no work burns down)
                idealData.push({ x: breakEnd, y: remainingWork });
                currentTime = breakEnd;
            }
        });
    
        return idealData;
    },

    buildActualBurndown() {
        const actualData = [];
        let remainingWork = this.totalPlannedMinutes;
        actualData.push({ x: 0, y: this.totalPlannedMinutes });

        const completed = this.activityLog
            .filter(a => a.action === 'moved_to_done')
            .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

        completed.forEach(activity => {
            const cardData = this.findCardData(activity.cardId);
            if (cardData) {
                remainingWork -= this.parseDuration(cardData.duration);
                const elapsed = Math.floor((new Date(activity.timestamp) - new Date(this.workshopStartTime)) / 60000);
                actualData.push({ x: elapsed, y: remainingWork });
            }
        });

        if (this.timerRunning || this.timerElapsed > 0) {
            const current = Math.floor(this.timerElapsed / 60000);
            if (actualData.length === 0 || actualData[actualData.length - 1].x !== current) {
                actualData.push({ x: current, y: remainingWork });
            }
        }
        return actualData;
    },

    createParkingLotLane() {
        const lane = document.createElement('div');
        lane.className = 'lane parking-lot';
        lane.dataset.session = 'parking-lot';
        const resolved = this.parkingLot.filter(n => n.resolved).length;
        const unresolved = this.parkingLot.length - resolved;
        
        lane.innerHTML = `
            <div class="lane-header" style="background: linear-gradient(135deg, #fff9e6 0%, #ffffff 100%);" onclick="WorkshopTracker.toggleLane(this.parentElement)">
                <div class="lane-left">
                    <div class="lane-collapse-btn">▼</div>
                </div>
                <div class="lane-center">
                    <div class="lane-icon">🅿️</div>
                    <div class="lane-title">Parking Lot - Questions & Follow-ups</div>
                    <div class="lane-time"></div>
                </div>
                <div class="lane-right">
                    <div class="lane-count">${unresolved} open, ${resolved} resolved</div>
                    <button class="add-parking-btn" onclick="event.stopPropagation(); WorkshopTracker.addParkingNote()">+ Add Note</button>
                </div>
            </div>
            <div class="lane-content">
                <div class="parking-notes-container" id="parkingNotesContainer"></div>
            </div>
        `;
        this.renderParkingNotes();
        return lane;
    },

    calculateMaxTitleWidth() {
        // Create a temporary element to measure text width
        const measurer = document.createElement('div');
        measurer.style.position = 'absolute';
        measurer.style.visibility = 'hidden';
        measurer.style.whiteSpace = 'nowrap';
        measurer.style.fontSize = '1.1rem';
        measurer.style.fontWeight = '600';
        measurer.style.fontFamily = getComputedStyle(document.body).fontFamily;
        document.body.appendChild(measurer);
        
        let maxWidth = 0;
        
        // Measure all session titles
        this.data.workshop.sessions.forEach(session => {
            measurer.textContent = session.title;
            const titleWidth = measurer.offsetWidth;
            maxWidth = Math.max(maxWidth, titleWidth);
        });
        
        // Measure parking lot title
        measurer.textContent = 'Parking Lot - Questions & Follow-ups';
        const parkingWidth = measurer.offsetWidth;
        maxWidth = Math.max(maxWidth, parkingWidth);
        
        document.body.removeChild(measurer);
        
        // Add space for icon (32px) + time (80px) + gaps (12px * 2)
        // The middle column needs: icon + gap + title + gap + time
        return maxWidth + 32 + 30 + 24 + 20; // Extra 40px padding
    },

    renderParkingNotes() {
        setTimeout(() => {
            const container = document.getElementById('parkingNotesContainer');
            if (!container) return;
            if (this.parkingLot.length === 0) {
                container.innerHTML = '<p style="text-align: center; color: #856404; padding: 20px;">No items yet.</p>';
                return;
            }
            container.innerHTML = this.parkingLot.map((note, i) => note.resolved ? `
                <div class="parking-note resolved" onclick="WorkshopTracker.editResolvedNote(${i})">
                    <div class="parking-note-text">${note.text}</div>
                    <div class="parking-note-answer">✅ ${note.answer || 'No answer'}</div>
                    <div class="parking-note-meta">Resolved</div>
                </div>
            ` : `
                <div class="parking-note">
                    <div class="parking-note-text">${note.text}</div>
                    <div class="parking-note-actions">
                        <button class="btn-resolve" onclick="WorkshopTracker.resolveParkingNote(${i})">✓ Resolve</button>
                        <button class="btn-delete" onclick="WorkshopTracker.deleteParkingNote(${i})">✕ Delete</button>
                    </div>
                </div>
            `).join('');
        }, 100);
    },

    addParkingNote() {
        const text = prompt('Enter your question or note:');
        if (!text) return;
        this.parkingLot.push({ text, timestamp: Date.now(), resolved: false, answer: null });
        this.saveParkingLot();
        this.renderParkingNotes();
        this.updateParkingCount();
    },

    resolveParkingNote(i) {
        const answer = prompt('Enter answer/comment:');
        if (answer === null) return;
        this.parkingLot[i].resolved = true;
        this.parkingLot[i].answer = answer;
        this.saveParkingLot();
        this.renderParkingNotes();
        this.updateParkingCount();
    },

    editResolvedNote(i) {
        const answer = prompt('Edit answer:', this.parkingLot[i].answer || '');
        if (answer === null) return;
        this.parkingLot[i].answer = answer;
        this.saveParkingLot();
        this.renderParkingNotes();
    },

    deleteParkingNote(i) {
        if (confirm('Delete this item?')) {
            this.parkingLot.splice(i, 1);
            this.saveParkingLot();
            this.renderParkingNotes();
            this.updateParkingCount();
        }
    },

    updateParkingCount() {
        const resolved = this.parkingLot.filter(n => n.resolved).length;
        const unresolved = this.parkingLot.length - resolved;
        const el = document.querySelector('.parking-lot .lane-count');
        if (el) el.textContent = `${unresolved} open, ${resolved} resolved`;
    },

    saveParkingLot() {
        localStorage.setItem('workshopParkingLot', JSON.stringify(this.parkingLot));
    },

    loadParkingLot() {
        try {
            this.parkingLot = JSON.parse(localStorage.getItem('workshopParkingLot')) || [];
        } catch(e) {
            this.parkingLot = [];
        }
    },

    createBreakIndicator(breakInfo) {
        const div = document.createElement('div');
        div.className = 'break-indicator';
        
        const duration = this.parseDuration(breakInfo.duration || '15 min');
        
        div.innerHTML = `
            <span class="break-title">${breakInfo.title || 'Break'}</span>
            <span class="break-duration">${breakInfo.duration || '15 minutes'}</span>
        `;
        
        // Store break data for modal
        div.onclick = () => this.openBreakModal({
            title: breakInfo.title || 'Break',
            duration: duration
        });
        
        return div;
    },

    openBreakModal(breakData) {
        const overlay = document.getElementById('breakOverlay');
        
        // Set content
        document.getElementById('breakModalTitle').textContent = breakData.title;
        document.getElementById('breakTimeInput').value = breakData.duration;
        
        // Reset state
        document.getElementById('breakTimeInput').parentElement.style.display = 'flex';
        document.getElementById('breakCountdown').style.display = 'none';
        
        const btn = document.getElementById('breakActionBtn');
        btn.textContent = '▶️ Start Break';
        btn.className = 'break-action-btn start';
        
        // Attach click handler
        btn.onclick = () => this.toggleBreakTimer();
        
        // Show modal
        overlay.classList.add('visible');
        this.pushEscHandler(() => this.closeBreakModal());
        
        // Close on background click
        overlay.onclick = (e) => {
            if (e.target === overlay) {
                this.closeBreakModal();
            }
        };
    },
    
    toggleBreakTimer() {
        const btn = document.getElementById('breakActionBtn');
        
        if (btn.classList.contains('start')) {
            this.startBreakTimer();
        } else {
            this.stopBreakTimer();
        }
    },
    
    startBreakTimer() {
        const inputEl = document.getElementById('breakTimeInput');
        
        const minutes = parseInt(inputEl.value);
        
        if (!minutes || minutes < 1) {
            alert('Please enter a valid duration');
            return;
        }
        
        // Hide input, show countdown
        const inputSection = document.getElementById('breakTimeInput').parentElement;
        inputSection.style.display = 'none';
        
        const countdownSection = document.getElementById('breakCountdown');
        countdownSection.style.display = 'block';
        
        // Update button
        const btn = document.getElementById('breakActionBtn');
        btn.textContent = '⏹️ Stop Break';
        btn.className = 'break-action-btn stop';
        
        // Start countdown
        const endTime = Date.now() + (minutes * 60 * 1000);
        const countdownEl = document.getElementById('breakCountdownTime');
        
        this.breakTimerInterval = setInterval(() => {
            const remaining = endTime - Date.now();
            
            if (remaining <= 0) {
                clearInterval(this.breakTimerInterval);
                countdownEl.textContent = '00:00';
                countdownEl.className = 'break-countdown-time critical';
                btn.textContent = '✅ Break Complete';
                btn.className = 'break-action-btn start';
                
                // Notification
                if ('Notification' in window && Notification.permission === 'granted') {
                    new Notification('Break Over! ⏰', {
                        body: 'Time to resume the workshop'
                    });
                }
                return;
            }
            
            const mins = Math.floor(remaining / 60000);
            const secs = Math.floor((remaining % 60000) / 1000);
            countdownEl.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
            
            // Color changes
            if (remaining < 60000) {
                countdownEl.className = 'break-countdown-time critical';
            } else if (remaining < 120000) {
                countdownEl.className = 'break-countdown-time warning';
            } else {
                countdownEl.className = 'break-countdown-time';
            }
        }, 1000);
    },
    
    stopBreakTimer() {
        if (this.breakTimerInterval) {
            clearInterval(this.breakTimerInterval);
            this.breakTimerInterval = null;
        }
        this.closeBreakModal();
        this.removeEscHandler('breakOverlay');
    },
    
    closeBreakModal() {
        if (this.breakTimerInterval) {
            clearInterval(this.breakTimerInterval);
            this.breakTimerInterval = null;
        }
        document.getElementById('breakOverlay').classList.remove('visible');
        this.removeEscHandler('breakOverlay');
    },

    createLane(session, num) {
        const lane = document.createElement('div');
        lane.className = `lane lane-${num}`;
        lane.dataset.session = session.id;
        
        // Calculate session total time
        let sessionTotalMinutes = 0;
        session.cards.forEach(card => {
            sessionTotalMinutes += this.parseDuration(card.duration);
        });
        
        lane.innerHTML = `
            <div class="lane-header" style="--session-color: ${session.color};" onclick="WorkshopTracker.toggleLane(this.parentElement)">
                <div class="lane-left">
                    <div class="lane-collapse-btn">▼</div>
                </div>
                <div class="lane-center">
                    <div class="lane-icon">${session.icon}</div>
                    <div class="lane-title">${session.title}</div>
                    <div class="lane-time">⏱️ ${this.formatTime(sessionTotalMinutes)}</div>
                </div>
                <div class="lane-right">
                    <div class="lane-count">${session.cards.length} topics</div>
                </div>
            </div>
            <div class="lane-content">
                <div class="columns-container"></div>
            </div>
        `;
        const container = lane.querySelector('.columns-container');
        ['todo', 'inprogress', 'done'].forEach(status => {
            container.appendChild(this.createColumn(status, session.cards, session.color, status === 'todo'));
        });
        return lane;
    },

    createColumn(status, cards, color, populate) {
        const col = document.createElement('div');
        col.className = `column column-${status}`;
        col.dataset.status = status;
        col.dataset.sessionColor = color;
        col.ondrop = (e) => this.drop(e);
        col.ondragover = (e) => { e.preventDefault(); e.currentTarget.classList.add('drag-over'); };
        col.ondragleave = (e) => { if (e.target === col) col.classList.remove('drag-over'); };
        const headers = { todo: 'To Do', inprogress: 'In Progress', done: 'Done ✓' };
        col.innerHTML = `<div class="column-header">${headers[status]}</div><div class="cards-container"></div>`;
        if (populate) {
            const container = col.querySelector('.cards-container');
            cards.forEach(c => container.appendChild(this.createCard(c, color)));
        }
        return col;
    },

    createCard(cardData, color) {
        const card = document.createElement('div');
        card.className = 'card';
        card.draggable = true;
        card.dataset.cardId = cardData.id;
        card.dataset.sessionColor = color;
        card.ondragstart = (e) => this.drag(e);
        card.onclick = () => this.showDetailView(cardData, color);
        const icon = this.getTypeIcon(cardData.type);
        const badge = ['activity', 'theory', 'discussion', 'practice'].includes(cardData.type) ? cardData.type : '';
        card.innerHTML = `
            <div class="card-title">${cardData.title}</div>
            <div class="card-meta">
                <span class="card-badge ${badge}">${icon} ${this.formatType(cardData.type)}</span>
                <span class="card-badge">⏱️ ${cardData.duration}</span>
            </div>
        `;
        return card;
    },

    showDetailView(cardData, sessionColor) {
        // Track last clicked card for speaker notes
        this.lastClickedCardId = cardData.id;
    
        const overlay = document.getElementById('detailOverlay');
        const container = document.getElementById('detailContentContainer');
        
        // Prepare content
        let contentHtml = '';
        if (cardData.content && cardData.content.length > 0) {
            contentHtml = cardData.content.length === 1 ?
                `<div class="detail-content-single">${cardData.content[0]}</div>` :
                `<ul class="detail-content-list">
                    ${cardData.content.map(item => `<li>${item}</li>`).join('')}
                </ul>`;
        }
        
        // Prepare image
        const hasImage = cardData.image ? true : false;
        const imageHtml = hasImage ? 
            `<div class="detail-image-container">
                <img src="${cardData.image}" alt="${cardData.title}" class="detail-image">
            </div>` : '';
        
        // Prepare links section
        let linksHtml = '';
        if (cardData.links && cardData.links.length > 0) {
            linksHtml = `
                <div class="detail-links-section">
                    <div class="detail-links-title">Links & Resources</div>
                    <div class="detail-links-grid">
                        ${cardData.links.map(link => `
                            <a href="${link.url}" target="_blank" class="detail-link-item" rel="noopener noreferrer">
                                ${link.title || link.url}
                            </a>
                        `).join('')}
                    </div>
                </div>`;
        }
        
        // Build complete detail view
        const gradient = this.createGradient(sessionColor);
        
        const detailHtml = `
            <div class="detail-header" style="background: ${gradient}">
                <div class="detail-title">${this.getTypeIcon(cardData.type)} ${cardData.title}</div>
                <div class="detail-meta">
                    <span>${this.formatType(cardData.type)}</span>
                    <span>⏱️ ${cardData.duration}</span>
                </div>
            </div>
            <div class="detail-body">
                <div class="detail-main-section ${hasImage ? 'has-image' : ''}">
                    <div class="detail-content-area">
                        ${contentHtml}
                    </div>
                    ${imageHtml}
                </div>
                ${linksHtml}
            </div>
        `;
        
        container.innerHTML = detailHtml;

        // Add background click to close
        overlay.onclick = (e) => {
            if (e.target === overlay) {
                this.hideDetailView();
            }
        };
        
        // Update speaker notes if window is open
        this.updateSpeakerNotes();

        const detailContent = container.querySelector('.detail-content');
        if (detailContent) {
            detailContent.style.display = '';
        }

        overlay.classList.add('visible');
        
        // Register ESC handler (but not in presentation mode - ESC exits presentation instead)
        if (!this.presentationMode) {
            this.pushEscHandler('detailOverlay', () => this.hideDetailView());
        }
    },

    getCardStatus(id) {
        const card = document.querySelector(`[data-card-id="${id}"]`);
        return card ? card.closest('.column')?.dataset.status || 'todo' : 'todo';
    },

    createGradient(color) {
        const hex = color.replace('#', '');
        const r = parseInt(hex.substr(0, 2), 16);
        const g = parseInt(hex.substr(2, 2), 16);
        const b = parseInt(hex.substr(4, 2), 16);
        const darker = `rgb(${Math.max(0, r - 40)}, ${Math.max(0, g - 40)}, ${Math.max(0, b - 40)})`;
        const lighter = `rgb(${Math.min(255, r + 20)}, ${Math.min(255, g + 20)}, ${Math.min(255, b + 20)})`;
        return `linear-gradient(135deg, ${darker} 0%, ${lighter} 100%)`;
    },

    hideDetailView() {
        document.getElementById('detailOverlay').classList.remove('visible');
        // Only remove ESC handler if not in presentation mode
        if (!this.presentationMode) {
            this.removeEscHandler('detailOverlay');
        }
    },

    getTypeIcon(type) {
        const icons = { activity: '🎯', theory: '📚', discussion: '💬', practice: '⚙️', concept: '💡', 
            roles: '👥', events: '📅', method: '📊', artifacts: '📋', important: '⚠️', 
            setup: '🎯', context: '🌍', ux: '🎨', takeaway: '🎁', closing: '🎬', intro: '👋' };
        return icons[type] || '📌';
    },

    formatType(type) {
        const names = { activity: 'Activity', theory: 'Theory', discussion: 'Discussion', practice: 'Practice',
            concept: 'Concept', roles: 'Roles', events: 'Events', method: 'Method', artifacts: 'Artifacts',
            important: 'Important', setup: 'Setup', context: 'Context', ux: 'UX', takeaway: 'Takeaway',
            closing: 'Closing', intro: 'Intro' };
        return names[type] || type;
    },

    parseDuration(duration) {
        const num = parseInt(duration);
        return duration.toLowerCase().includes('hour') ? num * 60 : num || 0;
    },

    formatTime(minutes) {
        return `${Math.floor(minutes / 60)}:${(minutes % 60).toString().padStart(2, '0')}`;
    },

    formatTimerDisplay(ms) {
        const sec = Math.floor(Math.abs(ms) / 1000);
        const sign = ms < 0 ? '-' : '';
        return `${sign}${Math.floor(sec/3600)}:${Math.floor((sec%3600)/60).toString().padStart(2,'0')}:${(sec%60).toString().padStart(2,'0')}`;
    },

    startCardTimer(cardId) {
        const cardData = this.findCardData(cardId);
        if (!cardData) return;
        
        const plannedMinutes = this.parseDuration(cardData.duration);
        const plannedMs = plannedMinutes * 60 * 1000;
        
        if (!this.cardTimers[cardId]) {
            // First time starting this card
            this.cardTimers[cardId] = {
                planned: plannedMs,
                elapsed: 0,
                startTime: Date.now(),
                running: true
            };
        } else {
            // Resuming a paused card
            this.cardTimers[cardId].startTime = Date.now() - this.cardTimers[cardId].elapsed;
            this.cardTimers[cardId].running = true;
        }
    },

    stopCardTimer(id) {
        if (this.cardTimers[id]?.running) {
            this.cardTimers[id].elapsed = Date.now() - this.cardTimers[id].startTime;
            this.cardTimers[id].running = false;
        }
    },

    resetCardTimer(id) {
        if (this.cardTimers[id]) {
            this.cardTimers[id].elapsed = 0;
            this.cardTimers[id].running = false;
        }
    },

    getCardTimerDisplay(id) {
        if (!this.cardTimers[id]) return '00:00';
        const t = this.cardTimers[id];
        const elapsed = t.running ? (Date.now() - t.startTime) : t.elapsed;
        return this.formatTimerDisplay(t.planned - elapsed);
    },

    drag(e) {
        e.dataTransfer.setData('cardId', e.target.dataset.cardId);
        e.dataTransfer.setData('sessionColor', e.target.dataset.sessionColor);
        e.dataTransfer.setData('cardHTML', e.target.outerHTML);
        e.target.classList.add('dragging');
    },

    drop(e) {
        e.preventDefault();
        const column = e.currentTarget.closest('.column');
        column.classList.remove('drag-over');
        const cardId = e.dataTransfer.getData('cardId');
        const color = e.dataTransfer.getData('sessionColor');
        const html = e.dataTransfer.getData('cardHTML');
        const dragging = document.querySelector('.card.dragging');
        const oldStatus = dragging?.closest('.column').dataset.status;
        const newStatus = column.dataset.status;
        if (dragging) dragging.remove();
        
        const temp = document.createElement('div');
        temp.innerHTML = html;
        const newCard = temp.firstChild;
        newCard.classList.remove('dragging');
        newCard.ondragstart = (e) => this.drag(e);
        newCard.onclick = () => {
            const data = this.findCardData(cardId);
            if (data) this.showDetailView(data, color);
        };
        column.querySelector('.cards-container').appendChild(newCard);
        
        if (newStatus === 'todo') {
            this.resetCardTimer(cardId);
        } else if (newStatus === 'inprogress') {
            this.startCardTimer(cardId);  // ← ADD THIS
        } else if (newStatus === 'done') {
            this.stopCardTimer(cardId);
        }
        
        if (this.workshopStarted && oldStatus !== newStatus) {
            this.logActivity({
                timestamp: new Date().toISOString(),
                cardId,
                cardTitle: this.findCardData(cardId)?.title || 'Unknown',
                action: `moved_to_${newStatus}`
            });
        }
        
        // NEW: Save card positions
        this.saveProgress();
        this.updateStats();
        this.updateSpeakerNotes();
    },

    findCardData(cardId) {
        for (const session of this.data.workshop.sessions) {
            const card = session.cards.find(c => c.id === cardId);
            if (card) return card;
        }
        return null;
    },
        
    findSessionTitle(cardId) {
        for (const session of this.data.workshop.sessions) {
            if (session.cards.find(c => c.id === cardId)) {
                return session.title;
            }
        }
        return 'Unknown Session';
    },

    logActivity(activity) {
        this.activityLog.push(activity);
        localStorage.setItem('workshopActivityLog', JSON.stringify(this.activityLog));
    },

    toggleLane(lane) {
        lane.classList.toggle('collapsed');
        this.saveState();
    },

    collapseAll() {
        document.querySelectorAll('.lane').forEach(l => l.classList.add('collapsed'));
        this.saveState();
    },
    
    expandAll() {
        document.querySelectorAll('.lane').forEach(l => l.classList.remove('collapsed'));
        this.saveState();
    },

    toggleAllLanes() {
        const lanes = document.querySelectorAll('.lane');
        const btn = document.getElementById('toggleAllLanesBtn');
        
        // Check if any lane is expanded
        const anyExpanded = Array.from(lanes).some(lane => !lane.classList.contains('collapsed'));
        
        if (anyExpanded) {
            // Collapse all
            lanes.forEach(lane => lane.classList.add('collapsed'));
            btn.textContent = '↕️';
            btn.setAttribute('data-tooltip', 'Expand All');
        } else {
            // Expand all
            lanes.forEach(lane => lane.classList.remove('collapsed'));
            btn.textContent = '↔️';
            btn.setAttribute('data-tooltip', 'Collapse All');
        }
        
        this.saveState();
    },

    toggleTimer() {
        this.timerRunning ? this.pauseTimer() : this.startTimer();
    },

    startTimer() {
        if (!this.workshopStarted) {
            this.workshopStarted = true;
            this.workshopStartTime = new Date().toISOString();
            this.logActivity({ timestamp: this.workshopStartTime, type: 'workshop_start', action: 'Workshop started' });
        }
        this.timerStartTime = Date.now() - this.timerElapsed;
        this.timerRunning = true;
        const btn = document.getElementById('timerBtn');
        btn.innerHTML = '⏸️';
        btn.setAttribute('data-tooltip', 'Pause Timer');
        this.timerInterval = setInterval(() => {
            this.timerElapsed = Date.now() - this.timerStartTime;
            this.updateTimerDisplay();
            this.updateStats();
            this.saveTimerState();
            this.updateSpeakerNotes();
        }, 1000);
    },

    pauseTimer() {
        this.timerRunning = false;
        clearInterval(this.timerInterval);
        const btn = document.getElementById('timerBtn');
        btn.innerHTML = '▶️';
        btn.setAttribute('data-tooltip', 'Resume Timer');
        this.saveTimerState();
    },

    resetTimer() {
        if (confirm('Reset timer?')) {
            this.pauseTimer();
            this.timerElapsed = 0;
            this.timerStartTime = null;
            document.getElementById('timerBtn').innerHTML = '▶️';
            this.updateTimerDisplay();
            this.updateStats();
            this.saveTimerState();
        }
    },

    updateTimerDisplay() {
        document.getElementById('timerDisplay').textContent = this.formatTimerDisplay(this.timerElapsed);
    },

    saveTimerState() {
        localStorage.setItem('workshopTimerState', JSON.stringify({
            elapsed: this.timerElapsed,
            running: this.timerRunning,
            workshopStarted: this.workshopStarted,
            workshopStartTime: this.workshopStartTime
        }));
    },

    loadTimerState() {
        try {
            const state = JSON.parse(localStorage.getItem('workshopTimerState'));
            if (state) {
                this.timerElapsed = state.elapsed || 0;
                this.workshopStarted = state.workshopStarted || false;
                this.workshopStartTime = state.workshopStartTime || null;
                state.running ? this.startTimer() : this.updateTimerDisplay();
            }
        } catch(e) {}
    },

    updateStats() {
        const done = document.querySelectorAll('.column-done .card').length;
        document.getElementById('cardProgress').textContent = `${done}/${this.totalCards}`;
        const cardPct = Math.round((done / this.totalCards) * 100);
        document.getElementById('cardPercent').textContent = `${cardPct}%`;
        document.getElementById('cardProgressBar').style.width = `${cardPct}%`;
        
        const elapsed = Math.floor(this.timerElapsed / 60000);
        document.getElementById('timeProgress').textContent = `${this.formatTime(elapsed)} / ${this.formatTime(this.totalPlannedMinutes)}`;
        
        const timePct = Math.min(100, Math.round((elapsed / this.totalPlannedMinutes) * 100));
        document.getElementById('timePercent').textContent = `${timePct}%`;
        document.getElementById('timeProgressBar').style.width = `${timePct}%`;
        
        const diff = elapsed - this.totalPlannedMinutes * (done / this.totalCards);
        const indicator = document.getElementById('timeIndicator');
        const bar = document.getElementById('timeProgressBar');
        
        if (diff < -10) {
            indicator.textContent = '🚀 Ahead';
            indicator.className = 'time-indicator time-ahead';
            bar.className = 'progress-fill time-ahead';
        } else if (diff <= 10) {
            indicator.textContent = '✓ On Track';
            indicator.className = 'time-indicator time-ontrack';
            bar.className = 'progress-fill time-ontrack';
        } else if (diff <= 30) {
            indicator.textContent = '⚠️ Behind';
            indicator.className = 'time-indicator time-behind';
            bar.className = 'progress-fill time-behind';
        } else {
            indicator.textContent = '🔴 Critical';
            indicator.className = 'time-indicator time-critical';
            bar.className = 'progress-fill time-critical';
        }
    },

    renderObjectives() {
        const objectives = this.data.workshop.learningObjectives || [];
        const list = document.getElementById('objectivesList');
        if (objectives.length === 0) {
            list.innerHTML = '<p style="text-align: center; opacity: 0.8; padding: 20px;">No learning objectives defined</p>';
            return;
        }
        
        list.innerHTML = objectives.map((obj, i) => {
            const votes = this.votes[i] || {};
            const avg = this.calculateAverage(i);
            const status = avg ? this.getObjectiveStatus(avg) : 'not_assessed';
            
            const statusConfig = {
                'exceeded': { icon: '🌟', label: 'Exceeded', color: '#4caf50' },
                'met_as_expected': { icon: '✅', label: 'Met', color: '#2196f3' },
                'met_minimally': { icon: '⚠️', label: 'Minimal', color: '#ff9800' },
                'not_met': { icon: '❌', label: 'Not Met', color: '#f44336' },
                'not_assessed': { icon: '⏳', label: 'Pending', color: '#9e9e9e' }
            };
            
            const config = statusConfig[status];
            
            return `
                <div class="objective-item" style="border-left-color: ${config.color}">
                    <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 8px;">
                        <span class="objective-number">${i + 1}</span>
                        ${avg ? `
                            <div style="display: flex; align-items: center; gap: 6px; font-size: 0.85rem;">
                                <span style="color: ${config.color}">${config.icon} ${config.label}</span>
                                <span style="background: ${config.color}22; color: ${config.color}; padding: 2px 8px; border-radius: 12px; font-weight: 700;">${avg.toFixed(1)}</span>
                            </div>
                        ` : `<span style="color: #9e9e9e; font-size: 0.85rem;">${config.icon} ${config.label}</span>`}
                    </div>
                    <span class="objective-text">${obj}</span>
                </div>
            `;
        }).join('');
    },

    toggleObjectives() {
        const overlay = document.getElementById('objectivesOverlay');
        
        if (overlay.classList.contains('visible')) {
            overlay.classList.remove('visible');
            this.removeEscHandler('objectivesOverlay');
            overlay.onclick = null; // Clear the click handler
        } else {
            this.renderObjectives();
            overlay.classList.add('visible');
            this.pushEscHandler('objectivesOverlay', () => {
                overlay.classList.remove('visible');
                this.removeEscHandler('objectivesOverlay');
                overlay.onclick = null;
            });
            
            // Add background click to close
            overlay.onclick = (e) => {
                if (e.target === overlay) {
                    overlay.classList.remove('visible');
                    this.removeEscHandler('objectivesOverlay');
                    overlay.onclick = null;
                }
            };
        }
    },

    loadHeaderState() {
        const headerContentVisible = localStorage.getItem('headerContentVisible');
        if (headerContentVisible === 'false') {
            const headerContent = document.getElementById('headerContent');
            const container = document.getElementById('boardContainer');
            const btn = document.getElementById('toggleHeaderBtn');
            
            headerContent.classList.add('hidden');
            container.classList.add('header-content-hidden');
            btn.textContent = '👁️‍🗨️';
            btn.setAttribute('data-tooltip', 'Show Header Details');
        }
    },

    openVoting() {
        this.renderVotingInterface();
        const overlay = document.getElementById('votingOverlay');
        overlay.classList.add('visible');
        this.pushEscHandler('votingOverlay', () => this.closeVoting());
        
        // Add background click to close
        overlay.onclick = (e) => {
            if (e.target === overlay) {
                this.closeVoting();
            }
        };
    },

    closeVoting() {
        const overlay = document.getElementById('votingOverlay');
        overlay.classList.remove('visible');
        this.removeEscHandler('votingOverlay');
        if (overlay) overlay.onclick = null;
    },

    renderVotingInterface() {
        const objectives = this.data.workshop.learningObjectives || [];
        const container = document.getElementById('votingContainer');
        if (objectives.length === 0) {
            container.innerHTML = '<p style="text-align: center; padding: 40px;">No objectives to vote on.</p>';
            return;
        }
        container.innerHTML = objectives.map((obj, objIdx) => {
            const teamVotes = this.teams.map(team => `
                <div class="team-vote-row">
                    <div class="team-label">${team.name}</div>
                    <div class="vote-buttons">
                        ${[1,2,3,4,5].map(v => `
                            <button class="vote-button vote-${v} ${this.votes[objIdx]?.[team.name] === v ? 'selected' : ''}"
                                    onclick="WorkshopTracker.castVote(${objIdx}, '${team.name}', ${v})">${v}</button>
                        `).join('')}
                    </div>
                    <div class="vote-average">${this.votes[objIdx]?.[team.name] || '-'}</div>
                </div>
            `).join('');
            const avg = this.calculateAverage(objIdx);
            return `
                <div class="objective-voting">
                    <div class="objective-voting-header">
                        <div class="obj-number">${objIdx + 1}</div>
                        <div class="obj-text">${obj}</div>
                    </div>
                    <div class="team-votes">${teamVotes}</div>
                    ${avg ? `<div class="objective-summary"><strong>Average: ${avg.toFixed(1)}</strong></div>` : ''}
                </div>
            `;
        }).join('');
    },

    castVote(objIdx, teamName, vote) {
        if (!this.votes[objIdx]) this.votes[objIdx] = {};
        this.votes[objIdx][teamName] = vote;
        this.saveVotes();
        this.renderVotingInterface();
    },

    calculateAverage(objIdx) {
        if (!this.votes[objIdx]) return null;
        const votes = Object.values(this.votes[objIdx]).filter(v => v != null);
        return votes.length ? votes.reduce((a,b) => a+b, 0) / votes.length : null;
    },

    getObjectiveStatus(average) {
        if (average >= 4.5) return 'exceeded';
        if (average >= 3.5) return 'met_as_expected';
        if (average >= 2.5) return 'met_minimally';
        return 'not_met';
    },
    
    saveVotes() {
        localStorage.setItem('workshopVotes', JSON.stringify(this.votes));
    },

    loadVotes() {
        try {
            this.votes = JSON.parse(localStorage.getItem('workshopVotes')) || {};
        } catch(e) {
            this.votes = {};
        }
    },

    exportVotes() {
        const objectives = this.data.workshop.learningObjectives || [];
        let results = `Workshop: ${this.data.workshop.title}\nDate: ${new Date().toLocaleString()}\n\n`;
        results += `Learning Objectives Assessment\n${'='.repeat(50)}\n\n`;
        let totalAvg = 0, count = 0;
        objectives.forEach((obj, i) => {
            const avg = this.calculateAverage(i);
            results += `Objective ${i + 1}: ${obj}\n`;
            this.teams.forEach(t => results += `  ${t.name}: ${this.votes[i]?.[t.name] || 'Not voted'}\n`);
            results += `  Average: ${avg ? avg.toFixed(2) : 'N/A'}\n\n`;
            if (avg) { totalAvg += avg; count++; }
        });
        if (count) results += `${'='.repeat(50)}\nOverall Average: ${(totalAvg/count).toFixed(2)} / 5.00\n`;
        const blob = new Blob([results], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `votes-${new Date().toISOString().split('T')[0]}.txt`;
        a.click();
        URL.revokeObjectURL(url);
    },

    loadTeams() {
        try {
            this.teams = JSON.parse(localStorage.getItem('workshopTeams')) || this.data.workshop.teams || [{name: 'Team 1', memberCount: 0, scenario: ''}];
        } catch(e) {
            this.teams = [{name: 'Team 1', memberCount: 0, scenario: ''}];
        }
    },

    saveTeams() {
        localStorage.setItem('workshopTeams', JSON.stringify(this.teams));
    },

    openTeamModal() {
        this.renderTeamList();
        document.getElementById('teamModal').classList.add('visible');
        this.pushEscHandler(() => this.closeTeamModal());
    },

    closeTeamModal() {
        document.getElementById('teamModal').classList.remove('visible');
        this.removeEscHandler(() => this.closeTeamModal());
    },

    renderTeamList() {
        document.getElementById('teamList').innerHTML = this.teams.map((t, i) => `
            <div class="team-item">
                <input type="text" value="${t.name}" onchange="WorkshopTracker.updateTeam(${i}, 'name', this.value)" placeholder="Team name">
                <input type="number" value="${t.memberCount || 0}" min="0" onchange="WorkshopTracker.updateTeam(${i}, 'memberCount', parseInt(this.value))" placeholder="Members">
                <input type="text" value="${t.scenario || ''}" onchange="WorkshopTracker.updateTeam(${i}, 'scenario', this.value)" placeholder="Scenario">
                <button class="btn-remove-team" onclick="WorkshopTracker.removeTeam(${i})">✕ Remove</button>
            </div>
        `).join('');
    },

    addTeam() {
        this.teams.push({ name: `Team ${this.teams.length + 1}`, memberCount: 0, scenario: '' });
        this.saveTeams();
        this.renderTeamList();
    },

    updateTeam(i, field, val) {
        this.teams[i][field] = val;
        this.saveTeams();
    },

    removeTeam(i) {
        if (this.teams.length === 1) {
            alert('Cannot remove last team.');
            return;
        }
        if (confirm(`Remove ${this.teams[i].name}?`)) {
            this.teams.splice(i, 1);
            this.saveTeams();
            this.renderTeamList();
        }
    },

    openSpeakerNotes() {
        // Mark speaker notes as open
        this.speakerNotesOpen = true;
        localStorage.setItem('speakerNotesOpen', 'true');

        if (this.speakerNotesWindow && !this.speakerNotesWindow.closed) {
            this.speakerNotesWindow.focus();
            return;
        }
        
        this.speakerNotesWindow = window.open('', 'SpeakerNotes', 'width=800,height=600');
        this.speakerNotesWindow.document.title = 'Speaker Notes - Workshop Tracker';
        
        // Set up auto-update interval (updates every second for countdown)
        this.speakerNotesUpdateInterval = setInterval(() => {
            this.updateSpeakerNotes();
        }, 1000);
        
        // Initial update
        this.updateSpeakerNotes();
        
        // Clean up when window closes
        this.speakerNotesWindow.addEventListener('beforeunload', () => {
            if (this.speakerNotesUpdateInterval) {
                clearInterval(this.speakerNotesUpdateInterval);
                this.speakerNotesUpdateInterval = null;
            }
            // Mark speaker notes as closed
            this.speakerNotesOpen = false;
            localStorage.setItem('speakerNotesOpen', 'false');
        });
    },

    updateSpeakerNotes() {
        if (!this.speakerNotesWindow || this.speakerNotesWindow.closed) {
            // Clear the interval if window is closed
            if (this.speakerNotesUpdateInterval) {
                clearInterval(this.speakerNotesUpdateInterval);
                this.speakerNotesUpdateInterval = null;
            }
            return;
        }
        
        // Get the current card - prioritize presentation mode
        let focusCardId;
        if (this.presentationMode && this.presentationCards && this.currentPresentationIndex >= 0) {
            const currentItem = this.presentationCards[this.currentPresentationIndex];
            // Only use presentation card if it's a card (not a break)
            if (currentItem && currentItem.type === 'card') {
                focusCardId = currentItem.cardData.id;
            }
        } else {
            // Fallback to last clicked card
            focusCardId = this.lastClickedCardId;
        }
        
// DEBUG: Add these lines
console.log('updateSpeakerNotes called');
console.log('presentationMode:', this.presentationMode);
console.log('currentPresentationIndex:', this.currentPresentationIndex);
console.log('focusCardId:', focusCardId);
console.log('lastClickedCardId:', this.lastClickedCardId);

        // Check if focus card is actually in progress
        const focusCardElement = focusCardId ? document.querySelector(`.card[data-card-id="${focusCardId}"]`) : null;
        const isInProgress = focusCardElement && focusCardElement.closest('.column-inprogress');
        
        if (!focusCardId || !isInProgress && !this.presentationMode) {
            this.speakerNotesWindow.document.body.innerHTML = `
                <style>
                    body {
                        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                        margin: 0;
                        padding: 30px;
                        background: #f8f9fa;
                    }
                    .placeholder {
                        background: white;
                        padding: 40px;
                        border-radius: 8px;
                        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                        text-align: center;
                    }
                    .placeholder-icon {
                        font-size: 4rem;
                        margin-bottom: 20px;
                        opacity: 0.3;
                    }
                    .placeholder-title {
                        font-size: 1.5rem;
                        color: #172b4d;
                        margin-bottom: 15px;
                        font-weight: 600;
                    }
                    .placeholder-text {
                        color: #5e6c84;
                        font-size: 1.1rem;
                        line-height: 1.6;
                        max-width: 500px;
                        margin: 0 auto;
                    }
                    .placeholder-steps {
                        margin-top: 30px;
                        padding-top: 30px;
                        border-top: 2px solid #e0e0e0;
                        text-align: left;
                        max-width: 500px;
                        margin-left: auto;
                        margin-right: auto;
                    }
                    .placeholder-steps h3 {
                        color: #172b4d;
                        font-size: 1.1rem;
                        margin-bottom: 15px;
                    }
                    .placeholder-steps ol {
                        color: #5e6c84;
                        line-height: 1.8;
                    }
                    .placeholder-steps li {
                        margin-bottom: 8px;
                    }
                </style>
                <div class="placeholder">
                    <div class="placeholder-icon">📝</div>
                    <div class="placeholder-title">Speaker Notes Ready</div>
                    <div class="placeholder-text">
                        No card is currently in focus. Move a card to "In Progress" and click it to see speaker notes with a live countdown timer here.
                    </div>
                    <div class="placeholder-steps">
                        <h3>How to use:</h3>
                        <ol>
                            <li>Drag a card to the "In Progress" column</li>
                            <li>Click on the card to view its details</li>
                            <li>The countdown timer and speaker notes will appear here automatically</li>
                            <li>Switch between cards by clicking different ones in "In Progress"</li>
                        </ol>
                    </div>
                </div>
            `;
            return;
        }
        
        const cardData = this.findCardData(focusCardId);
        const sessionTitle = this.findSessionTitle(focusCardId);
        const timer = this.cardTimers[focusCardId];
        
        if (!cardData || !timer) return;
        
        // Calculate countdown
        const elapsed = timer.running ? (Date.now() - timer.startTime) : timer.elapsed;
        const planned = timer.planned;
        const remaining = planned - elapsed;
        
        let countdownDisplay = '';
        let countdownClass = '';
        
        if (remaining > 0) {
            // Still time left
            const mins = Math.floor(remaining / 60000);
            const secs = Math.floor((remaining % 60000) / 1000);
            countdownDisplay = `${mins}:${secs.toString().padStart(2, '0')}`;
            
            if (remaining > 120000) { // More than 2 minutes
                countdownClass = 'time-good';
            } else if (remaining > 60000) { // 1-2 minutes
                countdownClass = 'time-warning';
            } else { // Less than 1 minute
                countdownClass = 'time-critical';
            }
        } else {
            // Overtime
            const overtime = Math.abs(remaining);
            const mins = Math.floor(overtime / 60000);
            const secs = Math.floor((overtime % 60000) / 1000);
            countdownDisplay = `+${mins}:${secs.toString().padStart(2, '0')}`;
            countdownClass = 'time-overtime';
        }
        
        // Update speaker notes window
        this.speakerNotesWindow.document.body.innerHTML = `
            <style>
                body {
                    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                    margin: 0;
                    padding: 30px;
                    background: #f8f9fa;
                }
                .header {
                    background: white;
                    padding: 20px;
                    border-radius: 8px;
                    margin-bottom: 20px;
                    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                }
                .session-title {
                    color: #5e6c84;
                    font-size: 0.9rem;
                    margin-bottom: 8px;
                }
                .card-title {
                    font-size: 1.5rem;
                    color: #172b4d;
                    margin: 0;
                }
                .countdown {
                    font-size: 4rem;
                    font-weight: 700;
                    font-family: 'Courier New', monospace;
                    text-align: center;
                    padding: 30px;
                    background: white;
                    border-radius: 8px;
                    margin-bottom: 20px;
                    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                }
                .time-good { color: #2e7d32; }
                .time-warning { color: #f57c00; }
                .time-critical { color: #d32f2f; animation: pulse 1s infinite; }
                .time-overtime { color: #c62828; background: #ffebee; animation: pulse 0.5s infinite; }
                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.7; }
                }
                .notes {
                    background: white;
                    padding: 20px;
                    border-radius: 8px;
                    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                    white-space: pre-wrap;
                    line-height: 1.6;
                    color: #172b4d;
                    font-size: 1.1rem;
                }
                .no-notes {
                    color: #95a5a6;
                    font-style: italic;
                }
            </style>
            <div class="header">
                <div class="session-title">${sessionTitle}</div>
                <h1 class="card-title">${cardData.title}</h1>
            </div>
            <div class="countdown ${countdownClass}">
                ${countdownDisplay}
            </div>
            <div class="notes ${!cardData.notes ? 'no-notes' : ''}">
                ${cardData.notes || 'No speaker notes available for this card.'}
            </div>
        `;
    },

    exportHandout() {
        // Ask user which format they want
        const format = prompt('Export format:\n1 = HTML\n2 = Markdown\n3 = Print PDF\n\nEnter 1, 2, or 3:', '1');
        
        if (!format) return; // User cancelled
        
        const includeSpeakerNotes = confirm('Include speaker notes in the export?');
        
        switch(format) {
            case '1':
                this.exportHTML(includeSpeakerNotes);
                break;
            case '2':
                this.exportMarkdown(includeSpeakerNotes);
                break;
            default:
                alert('Invalid format. Please enter 1, 2, or 3.');
        }
    },
    
    exportHTML(includeSpeakerNotes) {
        const presenter = this.data.workshop.presenter;
        const presenterText = presenter ? 
            (typeof presenter === 'object' ? `${presenter.name} - ${presenter.jobTitle}` : presenter) : '';
        
        const html = `<!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${this.data.workshop.title} - Handout</title>
        <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { 
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                background: #f5f6f8;
                padding: 40px 20px;
                line-height: 1.6;
                color: #172b4d;
            }
            .container { max-width: 1200px; margin: 0 auto; }
            
            /* Header */
            .header {
                background: white;
                padding: 40px;
                border-radius: 12px;
                box-shadow: 0 2px 8px rgba(0,0,0,0.1);
                margin-bottom: 30px;
            }
            h1 { 
                color: #0079bf;
                font-size: 2.5rem;
                margin-bottom: 15px;
                font-weight: 700;
            }
            .presenter { 
                color: #5e6c84;
                font-size: 1.1rem;
                margin-bottom: 10px;
            }
            .description { 
                color: #172b4d;
                font-size: 1rem;
                line-height: 1.6;
                margin-top: 15px;
                padding-top: 15px;
                border-top: 1px solid #e0e0e0;
            }
            
            /* Session */
            .session {
                margin: 30px 0;
                page-break-inside: avoid;
            }
            .session-title {
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                padding: 20px 30px;
                font-size: 1.5rem;
                font-weight: 600;
                border-radius: 8px;
                margin-bottom: 20px;
                box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
            }
            
            /* Card - matching detail view */
            .card {
                background: white;
                margin: 20px 0;
                padding: 30px;
                border-radius: 12px;
                box-shadow: 0 2px 8px rgba(0,0,0,0.1);
                page-break-inside: avoid;
            }
            .card-header {
                padding-bottom: 20px;
                margin-bottom: 20px;
                border-bottom: 2px solid #f4f5f7;
            }
            .card-title {
                font-size: 1.5rem;
                font-weight: 600;
                color: #172b4d;
                margin-bottom: 10px;
            }
            .card-meta {
                color: #5e6c84;
                font-size: 0.9rem;
                display: flex;
                gap: 15px;
            }
            
            /* Card body - 2/3 + 1/3 layout like detail view */
            .card-content-layout {
                display: grid;
                grid-template-columns: 2fr 1fr;
                gap: 30px;
                align-items: start;
                margin-bottom: 20px;
            }
            .card-content-layout.no-image {
                grid-template-columns: 1fr;
            }
            
            .card-content-area ul {
                list-style: none;
                padding: 0;
            }
            .card-content-area li {
                padding: 12px 0 12px 30px;
                position: relative;
                line-height: 1.6;
                font-size: 1.1rem;
            }
            .card-content-area li:before {
                content: "•";
                position: absolute;
                left: 0;
                color: #0079bf;
                font-weight: bold;
                font-size: 1.5rem;
            }
            .card-content-area .single-content {
                padding: 10px 0;
                line-height: 1.6;
                font-size: 1.1rem;
            }
            
            .card-image-area img {
                width: 100%;
                height: auto;
                max-height: 400px;
                object-fit: cover;
                border-radius: 8px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            }
            
            /* Links section - stays inside card */
            .card-links {
                background: #f8f9fa;
                padding: 20px;
                border-radius: 6px;
                border: 1px solid #e0e0e0;
                margin-top: 20px;
            }
            .card-links-title {
                font-size: 1.1rem;
                font-weight: 600;
                color: #172b4d;
                margin-bottom: 15px;
                display: flex;
                align-items: center;
                gap: 8px;
            }
            .card-links-title:before {
                content: "🔗";
                font-size: 1.3rem;
            }
            .card-links-grid {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
                gap: 10px;
            }
            .card-link-item {
                display: flex;
                align-items: center;
                padding: 12px 15px;
                background: white;
                border: 1px solid #dfe1e6;
                border-radius: 6px;
                text-decoration: none;
                color: #0079bf;
                font-weight: 500;
                transition: all 0.2s;
            }
            .card-link-item:before {
                content: "→";
                margin-right: 8px;
                font-weight: bold;
            }
            .card-link-item:hover {
                background: #e3f2fd;
                border-color: #0079bf;
                transform: translateX(4px);
            }
            
            /* Speaker notes - stays inside card */
            .speaker-notes {
                background: #fff9e6;
                padding: 20px;
                border-radius: 6px;
                border: 1px solid #ffc107;
                margin-top: 20px;
            }
            .speaker-notes-title {
                font-weight: 600;
                color: #856404;
                margin-bottom: 12px;
                font-size: 1.1rem;
            }
            .speaker-notes-content {
                color: #172b4d;
                white-space: pre-wrap;
                line-height: 1.6;
            }
            
            /* Parking lot */
            .parking-lot {
                background: white;
                padding: 30px;
                margin: 30px 0;
                border-radius: 12px;
                border: 2px dashed #ffc107;
                box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            }
            .parking-lot h2 {
                color: #856404;
                font-size: 1.8rem;
                margin-bottom: 20px;
            }
            .parking-lot ul {
                list-style: none;
                padding: 0;
            }
            .parking-lot li {
                padding: 15px;
                margin-bottom: 10px;
                background: #fff9e6;
                border-left: 4px solid #ffc107;
                border-radius: 4px;
            }
            .parking-lot li strong {
                color: #172b4d;
                display: block;
                margin-bottom: 5px;
            }
            .parking-lot li em {
                color: #5e6c84;
                font-style: normal;
            }
            
            /* Print styles */
            @media print {
                body { background: white; padding: 20px; }
                .session, .card { page-break-inside: avoid; }
                .card-link-item { border: 1px solid #ccc; }
            }
            
            /* Mobile responsive */
            @media (max-width: 768px) {
                .card-content-layout {
                    grid-template-columns: 1fr !important;
                }
                .card-links-grid {
                    grid-template-columns: 1fr;
                }
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>${this.data.workshop.title}</h1>
                ${presenterText ? `<p class="presenter">👤 ${presenterText}</p>` : ''}
                ${this.data.workshop.description ? `<div class="description">${this.data.workshop.description}</div>` : ''}
            </div>
            
            ${this.data.workshop.sessions.map(session => `
                <div class="session">
                    <div class="session-title">${session.icon} ${session.title}</div>
                    ${session.cards.map(card => `
                        <div class="card">
                            <div class="card-header">
                                <div class="card-title">${card.title}</div>
                                <div class="card-meta">
                                    <span>${card.type}</span>
                                    <span>⏱️ ${card.duration}</span>
                                </div>
                            </div>
                            
                            <div class="card-content-layout ${!card.image ? 'no-image' : ''}">
                                <div class="card-content-area">
                                    ${card.content && card.content.length > 0 ? (
                                        card.content.length === 1 ?
                                        `<div class="single-content">${card.content[0]}</div>` :
                                        `<ul>${card.content.map(item => `<li>${item}</li>`).join('')}</ul>`
                                    ) : ''}
                                </div>
                                ${card.image ? `
                                    <div class="card-image-area">
                                        <img src="${card.image}" alt="${card.title}">
                                    </div>
                                ` : ''}
                            </div>
                            
                            ${card.links && card.links.length > 0 ? `
                                <div class="card-links">
                                    <div class="card-links-title">Links & Resources</div>
                                    <div class="card-links-grid">
                                        ${card.links.map(link => `
                                            <a href="${link.url}" target="_blank" class="card-link-item" rel="noopener noreferrer">
                                                ${link.title || link.url}
                                            </a>
                                        `).join('')}
                                    </div>
                                </div>
                            ` : ''}
                            
                            ${includeSpeakerNotes && card.notes ? `
                                <div class="speaker-notes">
                                    <div class="speaker-notes-title">📝 Speaker Notes</div>
                                    <div class="speaker-notes-content">${card.notes}</div>
                                </div>
                            ` : ''}
                        </div>
                    `).join('')}
                </div>
            `).join('')}
            
            ${this.parkingLot.length > 0 ? `
                <div class="parking-lot">
                    <h2>🅿️ Questions & Follow-ups</h2>
                    <ul>
                        ${this.parkingLot.map(note => note.resolved ? 
                            `<li><strong>${note.text}</strong><br><em>✅ Answer: ${note.answer}</em></li>` :
                            `<li><strong>${note.text}</strong><br><em>⏳ Unresolved</em></li>`
                        ).join('')}
                    </ul>
                </div>
            ` : ''}
        </div>
    </body>
    </html>`;
    
        const blob = new Blob([html], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `workshop-handout${includeSpeakerNotes ? '-with-notes' : ''}.html`;
        a.click();
        URL.revokeObjectURL(url);
    },
    
    exportMarkdown(includeSpeakerNotes) {
        const presenter = this.data.workshop.presenter;
        const presenterText = presenter ? 
            (typeof presenter === 'object' ? `${presenter.name} - ${presenter.jobTitle}` : presenter) : '';
        
        let md = `# ${this.data.workshop.title}\n\n`;
        if (presenterText) md += `**Presenter:** ${presenterText}\n\n`;
        if (this.data.workshop.description) md += `${this.data.workshop.description}\n\n`;
        
        md += `---\n\n`;
        
        this.data.workshop.sessions.forEach(session => {
            md += `## ${session.icon} ${session.title}\n\n`;
            session.cards.forEach(card => {
                md += `### ${card.title}\n\n`;
                md += `**Type:** ${card.type} | **Duration:** ${card.duration}\n\n`;
                if (card.content && card.content.length > 0) {
                    card.content.forEach(item => md += `- ${item}\n`);
                    md += `\n`;
                }
                if (card.links && card.links.length > 0) {
                    md += `**Links:**\n`;
                    card.links.forEach(link => md += `- [${link.title || link.url}](${link.url})\n`);
                    md += `\n`;
                }
                if (includeSpeakerNotes && card.notes) {
                    md += `> **Speaker Notes:** ${card.notes}\n\n`;
                }
            });
        });
        
        if (this.parkingLot.length > 0) {
            md += `---\n\n## 🅿️ Questions & Follow-ups\n\n`;
            this.parkingLot.forEach(note => {
                md += note.resolved ? 
                    `- **${note.text}**\n  - *Answer: ${note.answer}*\n` :
                    `- ${note.text}\n`;
            });
        }
        
        const blob = new Blob([md], { type: 'text/markdown' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `workshop-handout${includeSpeakerNotes ? '-with-notes' : ''}.md`;
        a.click();
        URL.revokeObjectURL(url);
    },
    
    exportActivityLog() {
        if (!this.workshopStarted) {
            alert('Workshop has not been started yet. Start the timer to begin logging.');
            return;
        }
    
        this.workshopEndTime = new Date().toISOString();
        
        const objectives = this.data.workshop.learningObjectives || [];
        const objectivesData = objectives.map((obj, index) => {
            const votes = this.votes[index] || {};
            const avg = this.calculateAverage(index);
            return {
                id: index + 1,
                text: obj,
                votes: votes,
                average: avg ? parseFloat(avg.toFixed(2)) : null,
                status: avg ? this.getObjectiveStatus(avg) : 'not_assessed'
            };
        });
    
        // NEW: Enhanced parking lot stats
        const parkingLotStats = {
            totalQuestions: this.parkingLot.length,
            resolved: this.parkingLot.filter(n => n.resolved).length,
            unresolved: this.parkingLot.filter(n => !n.resolved).length,
            resolutionRate: this.parkingLot.length > 0 ? 
                `${((this.parkingLot.filter(n => n.resolved).length / this.parkingLot.length) * 100).toFixed(1)}%` : '0%',
            items: this.parkingLot.map(note => ({
                text: note.text,
                timestamp: note.timestamp,
                resolved: note.resolved,
                answer: note.answer || '',
                addedAt: new Date(note.timestamp).toLocaleString()
            }))
        };
    
        const doneCards = document.querySelectorAll('.column-done .card').length;
        const elapsedMinutes = Math.floor(this.timerElapsed / 60000);
        
        const log = {
            workshop: {
                title: this.data.workshop.title,
                presenter: this.data.workshop.presenter ? 
                    (typeof this.data.workshop.presenter === 'object' ? 
                        `${this.data.workshop.presenter.name} - ${this.data.workshop.presenter.jobTitle}` : 
                        this.data.workshop.presenter) : '',
                started: this.workshopStartTime,
                ended: this.workshopEndTime,
                totalDuration: this.formatTimerDisplay(this.timerElapsed),
                plannedDuration: this.formatTime(this.totalPlannedMinutes)
            },
            summary: {
                cards: {
                    total: this.totalCards,
                    completed: doneCards,
                    completionRate: `${((doneCards / this.totalCards) * 100).toFixed(1)}%`
                },
                timing: {
                    totalPlannedMinutes: this.totalPlannedMinutes,
                    totalActualMinutes: elapsedMinutes,
                    varianceMinutes: elapsedMinutes - this.totalPlannedMinutes,
                    variancePercentage: `${(((elapsedMinutes - this.totalPlannedMinutes) / this.totalPlannedMinutes) * 100).toFixed(1)}%`,
                    status: elapsedMinutes > this.totalPlannedMinutes ? 'overrun' : 'ahead'
                }
            },
            parkingLot: parkingLotStats,
            learningObjectives: {
                objectives: objectivesData,
                overallAverage: objectivesData.length > 0 ? 
                    parseFloat((objectivesData.reduce((sum, obj) => sum + (obj.average || 0), 0) / objectivesData.filter(obj => obj.average).length).toFixed(2)) : null
            },
            teams: this.teams,
            activities: this.activityLog
        };
    
        const blob = new Blob([JSON.stringify(log, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `activity-log-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
    },

    saveState() {
        const collapsed = Array.from(document.querySelectorAll('.lane.collapsed')).map(l => l.dataset.session);
        localStorage.setItem('workshopState', JSON.stringify({ collapsed }));
    },

    saveProgress() {
        const progress = [];
        document.querySelectorAll('.lane:not(.parking-lot)').forEach(lane => {
            const sessionId = lane.dataset.session;
            const columns = { todo: [], inprogress: [], done: [] };
            lane.querySelectorAll('.column').forEach(col => {
                const status = col.dataset.status;
                col.querySelectorAll('.card').forEach(c => columns[status].push(c.dataset.cardId));
            });
            progress.push({ sessionId, columns });
        });
        localStorage.setItem('workshopProgress', JSON.stringify(progress));
        localStorage.setItem('workshopCardTimers', JSON.stringify(this.cardTimers));
    },

    loadProgress() {
        try {
            const state = JSON.parse(localStorage.getItem('workshopState'));
            if (state) state.collapsed.forEach(id => {
                const lane = document.querySelector(`.lane[data-session="${id}"]`);
                if (lane) lane.classList.add('collapsed');
            });
        } catch(e) {}
    
        try {
            const progress = JSON.parse(localStorage.getItem('workshopProgress'));
            if (progress) {
                progress.forEach(sp => {
                    const lane = document.querySelector(`.lane[data-session="${sp.sessionId}"]`);
                    if (!lane) return;
                    const color = lane.querySelector('.column').dataset.sessionColor;
                    lane.querySelectorAll('.cards-container').forEach(c => c.innerHTML = '');
                    Object.keys(sp.columns).forEach(status => {
                        const container = lane.querySelector(`.column-${status} .cards-container`);
                        sp.columns[status].forEach(id => {
                            const data = this.findCardData(id);
                            if (data) container.appendChild(this.createCard(data, color));
                        });
                    });
                });
            }
            const timers = localStorage.getItem('workshopCardTimers');
            if (timers) this.cardTimers = JSON.parse(timers);
            const log = localStorage.getItem('workshopActivityLog');
            if (log) this.activityLog = JSON.parse(log);
            this.updateStats();
        } catch(e) {}
    },

    resetBoard() {
        if (confirm('Reset all progress? This cannot be undone.')) {
            // Stop timer if running
            if (this.timerRunning) {
                clearInterval(this.timerInterval);
                this.timerRunning = false;
            }
            
            // Log the reset action BEFORE clearing storage
            const currentElapsed = this.timerElapsed || 0;
            this.logActivity({
                type: 'board_reset',
                timestamp: new Date().toISOString(),
                action: 'Full board reset - all progress cleared and timer stopped',
                timerElapsedBeforeReset: this.formatTimerDisplay(currentElapsed)
            });
            
            // Clear ALL storage
            localStorage.clear();
            
            // Reload the page
            location.reload();
        }
    },

     // ESC Stack Management
     pushEscHandler(overlayId, closeFunction) {
        // Don't add duplicate handlers for the same overlay
        if (this.escStack.some(h => h.overlayId === overlayId)) {
            return null;
        }
        const id = ++this.escHandlerId;
        const handlerObj = { id, overlayId, closeFunction };
        this.escStack.push(handlerObj);
        return id;
    },

    popEscHandler() {
        if (this.escStack.length > 0) {
            return this.escStack.pop();
        }
        return null;
    },

    removeEscHandler(overlayId) {
        // Remove handler by overlay ID
        this.escStack = this.escStack.filter(h => h.overlayId !== overlayId);
    },

    attachEventListeners() {
        document.addEventListener('keydown', (e) => {
            // F5: Start presentation mode
            if (e.key === 'F5') {
                e.preventDefault();
                if (!this.presentationMode) {
                    this.startPresentationMode();
                }
                return;
            }
            
            // Escape: Close modals in priority order (LIFO)
            if (e.key === 'Escape') {
                // Check ESC stack first (highest priority)
                if (this.escStack.length > 0) {
                    const handler = this.popEscHandler();
                    if (handler && handler.closeFunction) {
                        handler.closeFunction();
                    }
                    return;
                }
                
                // Fallback: Check presentation mode
                if (this.presentationMode) {
                    this.exitPresentationMode();
                    return;
                }
                
                // Fallback: Check visible overlays (for backwards compatibility)
                if (this.blackScreenActive || this.whiteScreenActive) {
                    this.hideBlackScreen();
                    this.hideWhiteScreen();
                    return;
                }
                
                if (document.getElementById('breakOverlay').classList.contains('visible')) {
                    this.closeBreakModal();
                    return;
                }
                
                if (document.getElementById('votingOverlay').classList.contains('visible')) {
                    this.closeVoting();
                    return;
                }
                
                if (document.getElementById('teamModal').classList.contains('visible')) {
                    this.closeTeamModal();
                    return;
                }
                
                if (document.getElementById('burndownOverlay').classList.contains('visible')) {
                    this.closeBurndown();
                    return;
                }
                
                if (document.getElementById('objectivesOverlay').classList.contains('visible')) {
                    this.toggleObjectives();
                    return;
                }
                
                if (document.getElementById('detailOverlay').classList.contains('visible')) {
                    this.hideDetailView();
                    return;
                }
            }
            
            // Navigation keys (work in presentation mode and outside)
            if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'PageDown' || 
                e.key === 'ArrowDown' || e.key === 'n' || e.key === 'Enter') {
                if (this.presentationMode) {
                    e.preventDefault();
                    this.nextCard();
                } else if (e.key === ' ' && e.target === document.body) {
                    // Space bar toggles timer when not in input field
                    e.preventDefault();
                    this.toggleTimer();
                }
                return;
            }
            
            if (e.key === 'ArrowLeft' || e.key === 'PageUp' || 
                e.key === 'ArrowUp' || e.key === 'Backspace' || e.key === 'p') {
                if (this.presentationMode) {
                    e.preventDefault();
                    this.previousCard();
                }
                return;
            }
            
            // Home: First card
            if (e.key === 'Home' && this.presentationMode) {
                e.preventDefault();
                this.firstCard();
                return;
            }
            
            // End: Last card
            if (e.key === 'End' && this.presentationMode) {
                e.preventDefault();
                this.lastCard();
                return;
            }
            
            // B or . : Black screen
            if ((e.key === 'b' || e.key === '.') && !e.ctrlKey && !e.metaKey) {
                if (this.presentationMode) {
                    e.preventDefault();
                    this.toggleBlackScreen();
                }
                return;
            }
            
            // W or , : White screen
            if ((e.key === 'w' || e.key === ',') && !e.ctrlKey && !e.metaKey) {
                if (this.presentationMode) {
                    e.preventDefault();
                    this.toggleWhiteScreen();
                }
                return;
            }
            
            // Ctrl/Cmd + S: Save progress
            if (e.key === 's' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                this.saveProgress();
                return;
            }
            
            // N: Open speaker notes (only outside presentation)
            if (e.key === 'n' && !this.presentationMode && !e.ctrlKey && !e.metaKey) {
                this.openSpeakerNotes();
                return;
            }
            
            // O: Toggle objectives (only outside presentation)
            if (e.key === 'o' && !this.presentationMode && !e.ctrlKey && !e.metaKey) {
                this.toggleObjectives();
                return;
            }
        });
        
        document.addEventListener('dragend', (e) => {
            document.querySelectorAll('.column').forEach(c => c.classList.remove('drag-over'));
            e.target.classList.remove('dragging');
        });
    },

    // Build presentation card queue
    buildPresentationQueue() {
        this.presentationCards = [];
        this.data.workshop.sessions.forEach((session, sessionIndex) => {
            // Add all cards from the session
            session.cards.forEach(card => {
                this.presentationCards.push({
                    type: 'card',
                    cardData: card,
                    sessionId: session.id,
                    sessionColor: session.color
                });
            });
            
            // Add break after session if it exists (but not after last session)
            if (sessionIndex < this.data.workshop.sessions.length - 1 && session.breakAfter) {
                this.presentationCards.push({
                    type: 'break',
                    breakData: session.breakAfter,
                    sessionId: session.id,
                    sessionColor: session.color
                });
            }
        });
    },

    // Start presentation mode
    startPresentationMode() {
        if (this.presentationCards.length === 0) {
            this.buildPresentationQueue();
            if (this.speakerNotesOpen) {
                this.openSpeakerNotes();
            }
        }
        
        if (this.presentationCards.length === 0) {
            alert('No cards available for presentation');
            return;
        }
        
        this.presentationMode = true;
        
        // Determine starting index based on board state
        const resumeIndex = this.findResumeIndex();
        this.currentPresentationIndex = resumeIndex;
        
        // Hide board, show card
        document.getElementById('boardContainer').style.display = 'none';
        document.getElementById('controls').style.display = 'none';
        
        this.showPresentationCard(resumeIndex);
    },

    // Exit presentation mode
    exitPresentationMode() {
        this.presentationMode = false;
        this.currentPresentationIndex = -1;
        
        // Show board again
        document.getElementById('boardContainer').style.display = 'flex';
        document.getElementById('controls').style.display = 'flex';
        
        // Close any open card detail
        this.hideDetailView();
        
        // Close break modal if open
        const breakOverlay = document.getElementById('breakOverlay');
        if (breakOverlay.classList.contains('visible')) {
            this.stopBreakTimer(); // This will close and reset
        }
        
        // Remove presentation styling from break modal
        const modal = breakOverlay.querySelector('.break-modal-content');
        modal.classList.remove('presentation-break');
        
        // Hide screen overlays
        this.hideBlackScreen();
        this.hideWhiteScreen();
    },

    findResumeIndex() {
        // Find the first card (not break) that is NOT in "Done" column
        for (let i = 0; i < this.presentationCards.length; i++) {
            const item = this.presentationCards[i];
            
            // Skip breaks when finding resume point
            if (item.type === 'break') {
                continue;
            }
            
            const cardElement = document.querySelector(`[data-card-id="${item.cardData.id}"]`);
            
            if (cardElement) {
                const column = cardElement.closest('.column');
                const status = column?.dataset.status;
                
                // If card is in "In Progress" or "To Do", start here
                if (status === 'inprogress' || status === 'todo') {
                    return i;
                }
            }
        }
        
        // If all cards are done, reset all cards to "To Do" for fresh start
        this.presentationCards.forEach(item => {
            if (item.type === 'card') {
                this.moveCardToColumn(item.cardData.id, 'todo');
            }
        });
        
        return 0;
    },

    showPresentationCard(index) {
        console.log('showPresentationCard called with index:', index);
        
        if (index < 0 || index >= this.presentationCards.length) {
            console.log('Index out of bounds, returning');
            return;
        }
        
        const item = this.presentationCards[index];
        console.log('Item type:', item.type, 'Item:', item);
        this.currentPresentationIndex = index;
        
        // Always close detail view first (clean slate)
        const detailOverlay = document.getElementById('detailOverlay');
        if (detailOverlay.classList.contains('visible')) {
            console.log('Closing detail view');
            this.hideDetailView();
        }
        
        // Handle break items
        if (item.type === 'break') {
            console.log('Showing break');
            this.showPresentationBreak(item.breakData);
            return;
        }
        
        // Handle card items
        console.log('Showing card:', item.cardData.title);
        const cardInfo = item;
        
        // Only move cards if not already in correct position (for resume)
        const cardElement = document.querySelector(`[data-card-id="${cardInfo.cardData.id}"]`);
        const column = cardElement?.closest('.column');
        const currentStatus = column?.dataset.status;
        
        // If resuming and card is already in progress, don't move previous cards
        if (currentStatus !== 'inprogress') {
            this.movePresentationCards(index);
        }
        
        // Show card detail
        this.showDetailView(cardInfo.cardData, cardInfo.sessionColor);

        // Update speaker notes if window is open
        this.updateSpeakerNotes();
    },

    showPresentationBreak(breakData) {
        // Open break modal with presentation styling
        const overlay = document.getElementById('breakOverlay');
        const modal = overlay.querySelector('.break-modal-content');
        
        // Add presentation mode class for full-screen styling
        modal.classList.add('presentation-break');
        
        // Set break data
        document.getElementById('breakModalTitle').textContent = breakData.title || 'Break';
        const duration = this.parseDuration(breakData.duration || '15 min');
        document.getElementById('breakTimeInput').value = duration;
        
        // Reset UI state to editing mode
        document.getElementById('breakTimeInput').parentElement.style.display = 'flex';
        document.getElementById('breakCountdown').style.display = 'none';
        
        const btn = document.getElementById('breakActionBtn');
        btn.textContent = '▶️ Start Break';
        btn.className = 'break-action-btn start';
        btn.onclick = () => this.toggleBreakTimer();
        
        // Show overlay
        overlay.classList.add('visible');
    },

    // Move cards between columns as presentation progresses
    movePresentationCards(currentIndex) {
        // Move previous item to Done (only if it's a card, not a break)
        if (currentIndex > 0) {
            const prevItem = this.presentationCards[currentIndex - 1];
            // ✨ FIX: Only move if it's a card (breaks don't have cardData.id)
            if (prevItem.type === 'card') {
                this.moveCardToColumn(prevItem.cardData.id, 'done');
            }
        }
        
        // Move current card to In Progress
        const currentItem = this.presentationCards[currentIndex];
        // ✨ FIX: Only move if it's a card
        if (currentItem.type === 'card') {
            this.moveCardToColumn(currentItem.cardData.id, 'inprogress');
        }

        // Update last clicked card for speaker notes
        if (currentItem.type === 'card') {
            this.lastClickedCardId = currentItem.cardData.id;
        }
    },

    // Helper: Move card to specific column
    moveCardToColumn(cardId, targetStatus) {
        const card = document.querySelector(`[data-card-id="${cardId}"]`);
        if (!card) return;
        
        const currentColumn = card.closest('.column');
        const currentStatus = currentColumn?.dataset.status;
        
        if (currentStatus === targetStatus) return; // Already in target
        
        // Find target column in same lane
        const lane = card.closest('.lane');
        const targetColumn = lane.querySelector(`.column-${targetStatus}`);
        const targetContainer = targetColumn.querySelector('.cards-container');
        
        // Move card
        targetContainer.appendChild(card);
        
        // Update stats
        this.updateStats();
        this.saveProgress();
    },

    // Navigate to next card
    nextCard() {
        if (!this.presentationMode) return;
        
        if (this.blackScreenActive || this.whiteScreenActive) {
            console.log('Hiding black/white screen');
            this.hideBlackScreen();
            this.hideWhiteScreen();
            return;
        }
        
        // If currently in a break, close it and move to next item
        const breakOverlay = document.getElementById('breakOverlay');
        if (breakOverlay.classList.contains('visible')) {
            console.log('In break, moving to next item');
            this.stopBreakTimer(); // Closes break modal
            
            // Move to next item
            if (this.currentPresentationIndex < this.presentationCards.length - 1) {
                this.currentPresentationIndex++;
                console.log('Next index:', this.currentPresentationIndex, 'Type:', this.presentationCards[this.currentPresentationIndex].type);
                this.showPresentationCard(this.currentPresentationIndex);
            } else {
                this.exitPresentationMode();
            }
            return;
        }
        
        // Regular card navigation
        console.log('Regular navigation from index:', this.currentPresentationIndex);
        if (this.currentPresentationIndex < this.presentationCards.length - 1) {
            this.showPresentationCard(this.currentPresentationIndex + 1);
        } else {
            // Move last card to done before exiting
            const lastItem = this.presentationCards[this.presentationCards.length - 1];
            if (lastItem.type === 'card') {
                this.moveCardToColumn(lastItem.cardData.id, 'done');
            }
            this.exitPresentationMode();
        }
    },

    // Navigate to previous card
    previousCard() {
        if (!this.presentationMode) return;
        
        if (this.blackScreenActive || this.whiteScreenActive) {
            this.hideBlackScreen();
            this.hideWhiteScreen();
            return;
        }
        
        // If in break, close it before navigating back
        const breakOverlay = document.getElementById('breakOverlay');
        if (breakOverlay.classList.contains('visible')) {
            this.stopBreakTimer();
        }
        
        if (this.currentPresentationIndex > 0) {
            // Move current card back to todo if it's a card
            const currentItem = this.presentationCards[this.currentPresentationIndex];
            if (currentItem.type === 'card') {
                this.moveCardToColumn(currentItem.cardData.id, 'todo');
            }
            
            // Navigate to previous item (showPresentationCard will handle closing detail)
            this.showPresentationCard(this.currentPresentationIndex - 1);
        }
    },

    // Jump to first card
    firstCard() {
        if (!this.presentationMode) return;
        
        if (this.blackScreenActive || this.whiteScreenActive) {
            this.hideBlackScreen();
            this.hideWhiteScreen();
            return;
        }
        
        // Reset all cards to todo
        this.presentationCards.forEach(cardInfo => {
            this.moveCardToColumn(cardInfo.cardData.id, 'todo');
        });
        
        this.showPresentationCard(0);
    },

    // Jump to last card
    lastCard() {
        if (!this.presentationMode) return;
        
        if (this.blackScreenActive || this.whiteScreenActive) {
            this.hideBlackScreen();
            this.hideWhiteScreen();
            return;
        }
        
        this.showPresentationCard(this.presentationCards.length - 1);
    },

    // Toggle black screen
    toggleBlackScreen() {
        const overlay = document.getElementById('blackScreen');
        this.blackScreenActive = !this.blackScreenActive;
        
        if (this.blackScreenActive) {
            this.hideWhiteScreen();
            overlay.classList.add('active');
        } else {
            overlay.classList.remove('active');
        }
    },

    hideBlackScreen() {
        this.blackScreenActive = false;
        document.getElementById('blackScreen').classList.remove('active');
    },

    // Toggle white screen
    toggleWhiteScreen() {
        const overlay = document.getElementById('whiteScreen');
        this.whiteScreenActive = !this.whiteScreenActive;
        
        if (this.whiteScreenActive) {
            this.hideBlackScreen();
            overlay.classList.add('active');
        } else {
            overlay.classList.remove('active');
        }
    },

    hideWhiteScreen() {
        this.whiteScreenActive = false;
        document.getElementById('whiteScreen').classList.remove('active');
    },

};

function loadFromFile() {
    const input = document.getElementById('fileInput');
    if (!input.files[0]) {
        alert('Please select a file first.');
        return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const content = JSON.parse(e.target.result);
            localStorage.setItem('workshopContent', JSON.stringify(content));
            WorkshopTracker.init(content);
            document.getElementById('fileInputContainer').style.display = 'none';
            document.getElementById('boardContainer').style.display = 'flex';
            document.getElementById('controls').style.display = 'flex';
        } catch (error) {
            alert('Error: ' + error.message);
        }
    };
    reader.readAsText(input.files[0]);
}

function loadDefaultContent() {
    const content = {
        "workshop": {
            "title": "🎯 Scrum Training Workshop",
            "presenter": {
                "name": "Peter",
                "jobTitle": "Process Architect & Agile Coach",
                "link": "https://linkedin.com/in/your-profile"
            },
            "description": "One-day intensive Scrum training covering fundamentals, framework, and practical application with hands-on exercises",
            "learningObjectives": [
                "Explain the Scrum framework including all roles, events, and artifacts",
                "Facilitate a complete Sprint cycle from Planning to Retrospective",
                "Create and manage a Product Backlog with proper prioritization"
            ],
            "teams": [{ "name": "Team Alpha", "memberCount": 6, "scenario": "E-commerce platform Sprint simulation" }],
            "sessions": [{
                "id": "session-1",
                "title": "Session 1: Agile Foundations",
                "icon": "☕",
                "color": "#e3f2fd",
                "cards": [{
                    "id": "card-1",
                    "title": "Welcome & Introduction",
                    "type": "intro",
                    "duration": "15 min",
                    "image": "",
                    "content": ["Workshop objectives and agenda", "Participant introductions", "Setting expectations"],
                    "links": [{"title": "Scrum Guide", "url": "https://scrumguides.org"}],
                    "notes": "Welcome everyone warmly. Show learning objectives panel immediately."
                }],
                "breakAfter": { "title": "Coffee Break", "duration": "15 minutes" }
            }]
        }
    };
    localStorage.setItem('workshopContent', JSON.stringify(content));
    WorkshopTracker.init(content);
    document.getElementById('fileInputContainer').style.display = 'none';
    document.getElementById('boardContainer').style.display = 'flex';
    document.getElementById('controls').style.display = 'flex';
}

window.addEventListener('load', () => {
    const saved = localStorage.getItem('workshopContent');
    if (saved) {
        try {
            WorkshopTracker.init(JSON.parse(saved));
            document.getElementById('fileInputContainer').style.display = 'none';
            document.getElementById('boardContainer').style.display = 'flex';
            document.getElementById('controls').style.display = 'flex';
        } catch(e) {}
    }
});

