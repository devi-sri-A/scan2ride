// Global Data Store
let bookings = JSON.parse(localStorage.getItem('globalBookings')) || [];
let users = JSON.parse(localStorage.getItem('users')) || [];
let currentUser = null;
let selectedSeat = null;
let selectedPaymentMethod = 'card';
let currentBookingTicket = null;
let map = null;
let loyaltyPoints = parseInt(localStorage.getItem('loyaltyPoints')) || 0;
let appliedDiscount = 0;

const totalSeats = 40;

// Promo Codes
const promoOffers = [
    { code: "WELCOME20", discount: 20, minFare: 100 },
    { code: "WEEKEND10", discount: 10, minFare: 50 },
    { code: "GROUP15", discount: 15, minFare: 200 },
    { code: "SAVE25", discount: 25, minFare: 150 }
];

// ========== HELPER FUNCTIONS ==========
function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

function openModal(id) { 
    document.getElementById(id).classList.add('active'); 
}

function closeModal(id) { 
    const modal = document.getElementById(id);
    if(modal) modal.classList.remove('active'); 
}

function getSeats() {
    const bookedSeats = bookings.map(b => b.seatNumber);
    const seats = [];
    for(let i = 1; i <= totalSeats; i++) {
        seats.push({ number: i, isBooked: bookedSeats.includes(i) });
    }
    return seats;
}

function calculateFare() {
    const source = document.getElementById('source')?.value;
    const dest = document.getElementById('destination')?.value;
    let fare = 50;
    if(source === 'Airport' || dest === 'Airport') fare = 80;
    else if((source === 'City Center' && dest === 'University') || (source === 'University' && dest === 'City Center')) fare = 60;
    
    if (appliedDiscount > 0) {
        fare = Math.max(0, fare - appliedDiscount);
    }
    
    if(document.getElementById('fare-amount')) {
        document.getElementById('fare-amount').innerText = fare;
    }
    return fare;
}

function updatePointsDisplay() {
    const sidebarPoints = document.getElementById('sidebar-points');
    if(sidebarPoints) sidebarPoints.innerText = loyaltyPoints;
}

// ========== DATA MANAGEMENT ==========
function exportToCSV() {
    let csvContent = "Ticket ID,Passenger Name,Seat Number,Route,Date,Fare,Status\n";
    bookings.forEach(booking => {
        csvContent += `${booking.ticketId},${booking.passengerName},${booking.seatNumber},${booking.route},${booking.date},${booking.fare},${booking.status}\n`;
    });
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `scan2ride_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    showToast("CSV exported!");
}

function exportToJSON() {
    const data = { bookings, users, loyaltyPoints, exportDate: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'scan2ride_backup.json';
    link.click();
    showToast("Backup created!");
}

function restoreData() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.onchange = e => {
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = function(event) {
            try {
                const data = JSON.parse(event.target.result);
                if (data.bookings) localStorage.setItem('globalBookings', JSON.stringify(data.bookings));
                if (data.users) localStorage.setItem('users', JSON.stringify(data.users));
                if (data.loyaltyPoints) localStorage.setItem('loyaltyPoints', data.loyaltyPoints);
                bookings = data.bookings || [];
                users = data.users || [];
                loyaltyPoints = data.loyaltyPoints || 0;
                showToast("Data restored! Refreshing...");
                setTimeout(() => location.reload(), 1500);
            } catch (error) {
                alert('Invalid backup file');
            }
        };
        reader.readAsText(file);
    };
    input.click();
}

// ========== THEME ==========
function toggleTheme() {
    document.body.classList.toggle('dark-mode');
    localStorage.setItem('theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
    showToast(`${document.body.classList.contains('dark-mode') ? 'Dark' : 'Light'} mode activated`);
}

// ========== LOYALTY POINTS ==========
function addLoyaltyPoints(amount) {
    const pointsEarned = Math.floor(amount / 10);
    loyaltyPoints += pointsEarned;
    localStorage.setItem('loyaltyPoints', loyaltyPoints);
    updatePointsDisplay();
    showToast(`You earned ${pointsEarned} points! Total: ${loyaltyPoints}`);
}

function redeemPoints() {
    if (loyaltyPoints >= 100) {
        const discount = Math.floor(loyaltyPoints / 100) * 10;
        if (confirm(`You have ${loyaltyPoints} points. Redeem for ₹${discount} discount?`)) {
            loyaltyPoints -= (discount * 10);
            localStorage.setItem('loyaltyPoints', loyaltyPoints);
            appliedDiscount = discount;
            updatePointsDisplay();
            showToast(`₹${discount} discount applied!`);
            calculateFare();
            return discount;
        }
    } else {
        showToast(`Need 100 points. You have ${loyaltyPoints} points.`);
    }
    return 0;
}

function showLoyaltyPoints() {
    showToast(`⭐ You have ${loyaltyPoints} loyalty points! 100 points = ₹10 discount`);
}

// ========== REPORTS & CALENDAR ==========
function generateWeeklyReport() {
    const today = new Date();
    const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    const weeklyBookings = bookings.filter(b => new Date(b.date) >= weekAgo);
    const totalRevenue = weeklyBookings.reduce((sum, b) => sum + b.fare, 0);
    
    alert(`📊 Weekly Report\n\nPeriod: ${weekAgo.toLocaleDateString()} - ${today.toLocaleDateString()}\nBookings: ${weeklyBookings.length}\nRevenue: ₹${totalRevenue}\nPoints Earned: ${Math.floor(totalRevenue / 10)}`);
}

function showCalendarView() {
    const calendar = {};
    bookings.forEach(booking => {
        if (!calendar[booking.date]) calendar[booking.date] = [];
        calendar[booking.date].push(booking);
    });
    
    let message = "📅 Travel Calendar\n\n";
    for (let date in calendar) {
        const dayRevenue = calendar[date].reduce((sum, b) => sum + b.fare, 0);
        message += `${date}: ${calendar[date].length} trips, ₹${dayRevenue}\n`;
    }
    alert(message || "No bookings found");
}

// ========== SEARCH & FILTER ==========
function searchAndFilter() {
    const searchTerm = document.getElementById('searchInput')?.value.toLowerCase() || '';
    const filterDate = document.getElementById('filterDate')?.value || '';
    const filterRoute = document.getElementById('filterRoute')?.value || '';
    
    const userBookings = bookings.filter(b => b.userId === currentUser?.id);
    const filtered = userBookings.filter(booking => {
        const matchesSearch = booking.passengerName.toLowerCase().includes(searchTerm) ||
                             booking.ticketId.toLowerCase().includes(searchTerm);
        const matchesDate = !filterDate || booking.date === filterDate;
        const matchesRoute = !filterRoute || booking.route.includes(filterRoute);
        return matchesSearch && matchesDate && matchesRoute;
    });
    
    const tbody = document.getElementById('recent-tickets');
    if (tbody) {
        tbody.innerHTML = filtered.slice(0,10).map(b => `
            <tr>
                <td>${b.ticketId}</td>
                <td>${b.route}</td>
                <td>${b.seatNumber}</td>
                <td>${b.date}</td>
                <td>₹${b.fare}</td>
                <td><span class="status active">${b.status}</span></td>
                <td>
                    <button class="btn-small" onclick="showQR('${b.ticketId}')">📱 QR</button>
                    <button class="btn-small" style="background:#ef476f;color:white;" onclick="cancelTicket('${b.ticketId}')">❌</button>
                </td>
            </tr>
        `).join('');
    }
}

function cancelTicket(ticketId) {
    if (confirm('Cancel this ticket? 50% refund will be processed.')) {
        const index = bookings.findIndex(b => b.ticketId === ticketId);
        if (index !== -1) {
            bookings.splice(index, 1);
            localStorage.setItem('globalBookings', JSON.stringify(bookings));
            showToast("Ticket cancelled!");
            updateAllDashboards();
            searchAndFilter();
        }
    }
}

// ========== QR & TICKET FUNCTIONS ==========
function generateQRForTicket(ticketId, passengerName, seatNo, route) {
    const qrData = JSON.stringify({ ticketId, passengerName, seatNumber: seatNo, route, timestamp: new Date().toISOString() });
    const canvas = document.getElementById('ticket-qr-canvas');
    if(canvas) {
        QRCode.toCanvas(canvas, qrData, { width: 200, height: 200, margin: 2 });
    }
}

function downloadTicket() {
    const ticketElement = document.getElementById('ticket-display');
    html2canvas(ticketElement, { scale: 2 }).then(canvas => {
        const link = document.createElement('a');
        link.download = `ticket-${currentBookingTicket?.ticketId}.png`;
        link.href = canvas.toDataURL();
        link.click();
        showToast("Ticket downloaded!");
    });
}

function shareOnWhatsApp(ticket) {
    if (!ticket) return;
    const message = `🎫 Scan2Ride Ticket\nTicket: ${ticket.ticketId}\nPassenger: ${ticket.passengerName}\nSeat: ${ticket.seatNumber}\nRoute: ${ticket.route}\nDate: ${ticket.date}\nFare: ₹${ticket.fare}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank');
}

function showQR(ticketId) {
    const ticket = bookings.find(b => b.ticketId === ticketId);
    if(ticket) {
        currentBookingTicket = ticket;
        document.getElementById('ticket-info').innerHTML = `
            <p><strong>Ticket:</strong> ${ticket.ticketId}</p>
            <p><strong>Passenger:</strong> ${ticket.passengerName}</p>
            <p><strong>Seat:</strong> ${ticket.seatNumber}</p>
            <p><strong>Route:</strong> ${ticket.route}</p>
            <p><strong>Date:</strong> ${ticket.date}</p>
            <p><strong>Fare:</strong> ₹${ticket.fare}</p>
        `;
        generateQRForTicket(ticket.ticketId, ticket.passengerName, ticket.seatNumber, ticket.route);
        openModal('success-modal');
    }
}

function printAllTickets() {
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
        <html><head><title>Scan2Ride Tickets</title>
        <style>body{font-family:Arial;padding:20px}.ticket{border:2px solid #4361ee;margin-bottom:20px;padding:15px}</style>
        </head><body><h1>Scan2Ride - All Tickets</h1>
        ${bookings.map(b => `<div class="ticket"><h3>${b.ticketId}</h3><p>${b.passengerName} | Seat ${b.seatNumber} | ${b.route} | ${b.date} | ₹${b.fare}</p></div>`).join('')}
        </body></html>
    `);
    printWindow.document.close();
    printWindow.print();
}

// ========== BOOKING FUNCTIONS ==========
function renderSeatLayout(containerId, clickable = true) {
    const container = document.getElementById(containerId);
    if(!container) return;
    const seats = getSeats();
    container.innerHTML = seats.map(seat => `
        <div class="seat ${seat.isBooked ? 'booked' : 'available'} ${selectedSeat === seat.number ? 'selected' : ''}"
             onclick="${clickable && !seat.isBooked ? `selectSeat(${seat.number})` : ''}">
            ${seat.number} ${seat.isBooked ? '🔴' : '🟢'}
        </div>
    `).join('');
}

function selectSeat(seatNo) {
    selectedSeat = seatNo;
    renderSeatLayout('booking-seats', true);
    calculateFare();
}

function openBookingForm() {
    if(!currentUser) return;
    selectedSeat = null;
    appliedDiscount = 0;
    renderSeatLayout('booking-seats', true);
    document.getElementById('journey-date').valueAsDate = new Date();
    openModal('booking-modal');
}

function quickBookFavorite() {
    const favorites = JSON.parse(localStorage.getItem('favoriteRoutes')) || [];
    if (favorites.length > 0) {
        const last = favorites[favorites.length - 1];
        document.getElementById('source').value = last.source;
        document.getElementById('destination').value = last.destination;
        openBookingForm();
    } else {
        showToast("Book a ticket first to save favorite!");
    }
}

function saveFavoriteRoute(source, destination, seatNumber) {
    const favorites = JSON.parse(localStorage.getItem('favoriteRoutes')) || [];
    favorites.push({ source, destination, seatNumber, date: new Date().toISOString() });
    localStorage.setItem('favoriteRoutes', JSON.stringify(favorites.slice(-5)));
}

function applyPromoCode() {
    const code = document.getElementById('promo-code')?.value.toUpperCase();
    const offer = promoOffers.find(o => o.code === code);
    const fare = calculateFare();
    
    if (offer && fare >= offer.minFare) {
        const discount = (fare * offer.discount) / 100;
        const newFare = fare - discount;
        document.getElementById('fare-amount').innerText = newFare.toFixed(0);
        showToast(`✅ ${code} applied! Saved ₹${discount.toFixed(0)}`);
        return newFare;
    } else if (offer) {
        showToast(`Minimum ₹${offer.minFare} required`);
    } else {
        showToast('Invalid promo code');
    }
    return fare;
}

function proceedToPayment() {
    if(!selectedSeat) { alert('Select a seat'); return; }
    if(getSeats().find(s => s.number === selectedSeat)?.isBooked) { alert('Seat already booked!'); return; }
    
    if (confirm('Redeem loyalty points for discount?')) redeemPoints();
    
    const fare = calculateFare();
    document.getElementById('pay-amount').innerText = fare;
    closeModal('booking-modal');
    openModal('payment-modal');
}

function selectPaymentMethod(method) {
    selectedPaymentMethod = method;
    document.querySelectorAll('.payment-method').forEach(m => m.classList.remove('active'));
    event.target.closest('.payment-method').classList.add('active');
    
    document.getElementById('card-payment-form').style.display = method === 'card' ? 'block' : 'none';
    document.getElementById('upi-payment-form').style.display = method === 'upi' ? 'block' : 'none';
    document.getElementById('netbanking-payment-form').style.display = method === 'netbanking' ? 'block' : 'none';
}

function validatePaymentDetails() {
    if(selectedPaymentMethod === 'card') {
        const cardNum = document.getElementById('card-number').value.replace(/\s/g, '');
        if(cardNum.length !== 16) { alert('Valid 16-digit card number'); return false; }
        if(!document.getElementById('card-name').value) { alert('Enter cardholder name'); return false; }
        if(!document.getElementById('expiry-date').value.match(/^\d{2}\/\d{2}$/)) { alert('Valid expiry (MM/YY)'); return false; }
        if(document.getElementById('cvv').value.length !== 3) { alert('Valid CVV'); return false; }
    } else if(selectedPaymentMethod === 'upi') {
        if(!document.getElementById('upi-id').value.includes('@')) { alert('Valid UPI ID (username@upi)'); return false; }
    }
    return true;
}

function processRealPayment() {
    if(!validatePaymentDetails()) return;
    
    document.getElementById('payment-loader').style.display = 'block';
    
    setTimeout(() => {
        const source = document.getElementById('source').value;
        const dest = document.getElementById('destination').value;
        const date = document.getElementById('journey-date').value;
        let fare = calculateFare();
        
        const newBooking = {
            id: 'TKT' + Date.now(),
            ticketId: 'TKT' + Date.now().toString().slice(-6),
            passengerName: currentUser.name,
            passengerEmail: currentUser.email,
            passengerPhone: currentUser.phone,
            seatNumber: selectedSeat,
            source, destination: dest,
            route: `${source} → ${dest}`,
            date, fare,
            status: 'active',
            bookingTime: new Date().toISOString(),
            userId: currentUser.id,
            paymentMethod: selectedPaymentMethod
        };
        
        bookings.push(newBooking);
        localStorage.setItem('globalBookings', JSON.stringify(bookings));
        addLoyaltyPoints(fare);
        saveFavoriteRoute(source, dest, selectedSeat);
        currentBookingTicket = newBooking;
        
        document.getElementById('payment-loader').style.display = 'none';
        closeModal('payment-modal');
        
        document.getElementById('ticket-info').innerHTML = `
            <p><strong>${newBooking.ticketId}</strong></p>
            <p>${newBooking.passengerName}</p>
            <p>Seat ${newBooking.seatNumber}</p>
            <p>${newBooking.route}</p>
            <p>${newBooking.date}</p>
            <p>₹${newBooking.fare}</p>
        `;
        generateQRForTicket(newBooking.ticketId, newBooking.passengerName, newBooking.seatNumber, newBooking.route);
        openModal('success-modal');
        updateAllDashboards();
    }, 2000);
}

// ========== VERIFICATION ==========
function verifyTicketByQR() {
    const ticketId = document.getElementById('verify-ticket-id').value;
    if(!ticketId) { alert('Enter Ticket ID'); return; }
    
    const ticket = bookings.find(b => b.ticketId === ticketId);
    const resultDiv = document.getElementById('verification-result');
    
    if(ticket) {
        resultDiv.innerHTML = `<div style="background:#e8f5e9;padding:15px;border-radius:10px;margin-top:10px;">
            <h4 style="color:#4caf50;">✅ Valid Ticket</h4>
            <p><strong>${ticket.passengerName}</strong> | Seat ${ticket.seatNumber}</p>
            <p>${ticket.route} | ${ticket.date}</p>
            <button class="btn-small" onclick="markTicketUsed('${ticket.ticketId}')">Mark Used</button>
        </div>`;
    } else {
        resultDiv.innerHTML = `<div style="background:#ffebee;padding:15px;border-radius:10px;"><h4 style="color:#f44336;">❌ Invalid Ticket</h4></div>`;
    }
}

function markTicketUsed(ticketId) {
    const ticket = bookings.find(b => b.ticketId === ticketId);
    if(ticket) {
        ticket.status = 'used';
        localStorage.setItem('globalBookings', JSON.stringify(bookings));
        showToast("Ticket marked as used!");
        updateAllDashboards();
    }
}

// ========== DASHBOARD UPDATES ==========
function updateAllDashboards() {
    updatePassengerDashboard();
    updateConductorDashboard();
    updateAdminDashboard();
    updateStatsCards();
}

function updateStatsCards() {
    if(!currentUser) return;
    
    const userBookings = bookings.filter(b => b.userId === currentUser.id);
    const activeBookings = userBookings.filter(b => b.status === 'active');
    const totalSpent = userBookings.reduce((sum, b) => sum + b.fare, 0);
    
    const statsHTML = `
        <div class="stat-card" onclick="showAllTickets()">
            <div class="stat-icon">🎫</div>
            <div class="stat-value">${userBookings.length}</div>
            <div class="stat-label">Total Tickets</div>
        </div>
        <div class="stat-card" onclick="showActiveTickets()">
            <div class="stat-icon">✅</div>
            <div class="stat-value">${activeBookings.length}</div>
            <div class="stat-label">Active Tickets</div>
        </div>
        <div class="stat-card" onclick="showTotalSpent()">
            <div class="stat-icon">💰</div>
            <div class="stat-value">₹${totalSpent}</div>
            <div class="stat-label">Total Spent</div>
        </div>
        <div class="stat-card" onclick="showLoyaltyPoints()">
            <div class="stat-icon">⭐</div>
            <div class="stat-value">${loyaltyPoints}</div>
            <div class="stat-label">Loyalty Points</div>
        </div>
    `;
    
    const statsContainer = document.getElementById('stats-container');
    if(statsContainer) statsContainer.innerHTML = statsHTML;
}

function updatePassengerDashboard() {
    if(!currentUser || currentUser.role !== 'passenger') return;
    searchAndFilter();
}

function updateConductorDashboard() {
    const todayBookings = bookings.filter(b => b.date === new Date().toISOString().split('T')[0]);
    const revenue = todayBookings.reduce((sum, b) => sum + b.fare, 0);
    const bookedSeats = bookings.length;
    const availableSeats = totalSeats - bookedSeats;
    
    const statsHTML = `
        <div class="stat-card"><div class="stat-icon">👥</div><div class="stat-value">${todayBookings.length}</div><div class="stat-label">Today's Passengers</div></div>
        <div class="stat-card"><div class="stat-icon">💰</div><div class="stat-value">₹${revenue}</div><div class="stat-label">Today's Revenue</div></div>
        <div class="stat-card"><div class="stat-icon">🪑</div><div class="stat-value">${availableSeats}</div><div class="stat-label">Available Seats</div></div>
    `;
    document.getElementById('conductor-stats').innerHTML = statsHTML;
    
    const seatContainer = document.getElementById('seat-layout');
    const seats = getSeats();
    if(seatContainer) {
        seatContainer.innerHTML = seats.map(seat => `
            <div class="seat ${seat.isBooked ? 'booked' : 'available'}">
                ${seat.number} ${seat.isBooked ? '🔴' : '🟢'}
            </div>
        `).join('');
    }
    
    document.getElementById('passenger-list').innerHTML = bookings.map(b => `
        <tr><td>${b.passengerName}</td><td>${b.seatNumber}</td><td>${b.route}</td><td>${b.ticketId}</td><td><span class="status active">${b.status}</span></td></tr>
    `).join('');
}

function updateAdminDashboard() {
    const totalRevenue = bookings.reduce((sum, b) => sum + b.fare, 0);
    const uniquePassengers = new Set(bookings.map(b => b.userId)).size;
    const occupancy = (bookings.length / totalSeats) * 100;
    
    const statsHTML = `
        <div class="stat-card"><div class="stat-icon">🚌</div><div class="stat-value">1</div><div class="stat-label">Active Buses</div></div>
        <div class="stat-card"><div class="stat-icon">👥</div><div class="stat-value">${uniquePassengers}</div><div class="stat-label">Total Passengers</div></div>
        <div class="stat-card"><div class="stat-icon">💰</div><div class="stat-value">₹${totalRevenue}</div><div class="stat-label">Total Revenue</div></div>
        <div class="stat-card"><div class="stat-icon">📊</div><div class="stat-value">${Math.round(occupancy)}%</div><div class="stat-label">Occupancy</div></div>
    `;
    document.getElementById('admin-stats').innerHTML = statsHTML;
    
    document.getElementById('all-bookings').innerHTML = bookings.map(b => `
        <tr><td>${b.ticketId}</td><td>${b.passengerName}</td><td>${b.seatNumber}</td><td>${b.route}</td><td>${b.date}</td><td>₹${b.fare}</td><td><button class="btn-small" onclick="showQR('${b.ticketId}')">📱 QR</button></td></tr>
    `).join('');
}

function showAllTickets() { searchAndFilter(); showToast("Showing all tickets"); }
function showActiveTickets() {
    const active = bookings.filter(b => b.userId === currentUser?.id && b.status === 'active');
    document.getElementById('recent-tickets').innerHTML = active.map(b => `<tr><td>${b.ticketId}</td><td>${b.route}</td><td>${b.seatNumber}</td><td>${b.date}</td><td>₹${b.fare}</td><td><span class="status active">${b.status}</span></td><td><button class="btn-small" onclick="showQR('${b.ticketId}')">📱 QR</button></td></tr>`).join('');
    showToast(`Showing ${active.length} active tickets`);
}
function showTotalSpent() {
    const total = bookings.filter(b => b.userId === currentUser?.id).reduce((sum, b) => sum + b.fare, 0);
    showToast(`Total spent: ₹${total}`);
}
function viewHistory() { searchAndFilter(); }

// ========== MAP & LIVE TRACKING ==========
function openLiveMap() {
    openModal('map-modal');
    if(!map) {
        map = L.map('map').setView([28.6139, 77.2090], 13);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
        
        const routePoints = [
            { lat: 28.6139, lng: 77.2090, name: 'City Center' },
            { lat: 28.6250, lng: 77.2100, name: 'Mall Road' },
            { lat: 28.6350, lng: 77.2150, name: 'University' },
            { lat: 28.6450, lng: 77.2200, name: 'Railway Station' }
        ];
        
        let idx = 0;
        const marker = L.marker([28.6139, 77.2090]).addTo(map).bindPopup('Bus BC-101');
        
        setInterval(() => {
            idx = (idx + 1) % routePoints.length;
            const point = routePoints[idx];
            marker.setLatLng([point.lat, point.lng]);
            marker.bindPopup(`Bus at ${point.name}`).openPopup();
            document.getElementById('bus-location').innerText = point.name;
            document.getElementById('next-stop').innerText = routePoints[(idx + 1) % routePoints.length].name;
            document.getElementById('eta').innerText = Math.floor(Math.random() * 10) + 3;
        }, 8000);
    }
    
    // Traffic simulation
    const trafficLevels = ['Light', 'Moderate', 'Heavy'];
    setInterval(() => {
        document.getElementById('traffic-status').innerText = trafficLevels[Math.floor(Math.random() * 3)];
    }, 30000);
}

// ========== CHATBOT ==========
function toggleChatbot() {
    const container = document.getElementById('chatbot-container');
    container.style.display = container.style.display === 'none' ? 'block' : 'none';
}

function openChatbot() { 
    document.getElementById('chatbot-container').style.display = 'block'; 
}

function closeChatbot() { 
    document.getElementById('chatbot-container').style.display = 'none'; 
}

const chatbotKnowledge = {
    "how to book": "To book: Click 'Book New Ticket' → Select green seat → Choose route → Pay → Download QR",
    "bus routes": "Routes: City Center↔Railway Station (₹50), Mall Road↔University (₹40), Airport↔City Center (₹80)",
    "payment": "We accept Cards, UPI (Google Pay, PhonePe), and Net Banking",
    "cancel": "Cancel anytime before 2 hours for 50% refund. Go to ticket history → Cancel",
    "points": `You have ${loyaltyPoints} points! 100 points = ₹10 discount`,
    "default": "Ask me about: booking, routes, payment, cancellation, or loyalty points!"
};

function sendChatMessage() {
    const input = document.getElementById('chatbot-input');
    const message = input.value.trim();
    if(!message) return;
    
    const messagesDiv = document.getElementById('chatbot-messages');
    messagesDiv.innerHTML += `<div class="message user">${message}</div>`;
    input.value = '';
    
    setTimeout(() => {
        let response = chatbotKnowledge.default;
        const lowerMsg = message.toLowerCase();
        for(const [key, value] of Object.entries(chatbotKnowledge)) {
            if(lowerMsg.includes(key)) { response = value; break; }
        }
        messagesDiv.innerHTML += `<div class="message bot">${response}</div>`;
        messagesDiv.scrollTop = messagesDiv.scrollHeight;
    }, 500);
}

function showHelp() {
    alert("📚 Scan2Ride Help\n\n• Book tickets by selecting green seats\n• Earn loyalty points on every booking\n• Use promo codes for discounts\n• Track buses on live map\n• Download tickets as QR codes\n• Export data to CSV for records");
}

// ========== AUTHENTICATION ==========
function handleLogin() {
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    const role = document.querySelector('.role-option.active').dataset.role;
    const user = users.find(u => u.email === email && u.password === password && u.role === role);
    if(!user) { alert('Invalid credentials'); return; }
    currentUser = user;
    localStorage.setItem('currentUser', JSON.stringify(user));
    showApp();
}

function handleRegister() {
    const name = document.getElementById('register-name').value;
    const email = document.getElementById('register-email').value;
    const phone = document.getElementById('register-phone').value;
    const password = document.getElementById('register-password').value;
    const role = document.querySelector('.role-option.active').dataset.role;
    if(users.find(u => u.email === email)) { alert('Email exists'); return; }
    users.push({ id: Date.now(), name, email, phone, password, role, registeredAt: new Date().toISOString() });
    localStorage.setItem('users', JSON.stringify(users));
    alert('Registration successful! Please login.');
    showLoginForm();
}

function demoLogin(role) {
    const demoUser = {
        id: Date.now(),
        name: role === 'passenger' ? 'John Passenger' : role === 'conductor' ? 'Raj Conductor' : 'Admin User',
        email: `${role}@scan2ride.com`,
        phone: '9999999999',
        password: 'demo123',
        role: role
    };
    if(!users.find(u => u.email === demoUser.email)) {
        users.push(demoUser);
        localStorage.setItem('users', JSON.stringify(users));
    }
    currentUser = demoUser;
    localStorage.setItem('currentUser', JSON.stringify(demoUser));
    showApp();
}

function showApp() {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('app-container').style.display = 'block';
    document.getElementById('user-name').innerText = currentUser.name;
    document.getElementById('user-role').innerText = currentUser.role;
    document.getElementById('user-avatar').innerText = currentUser.name[0];
    
    if(localStorage.getItem('theme') === 'dark') document.body.classList.add('dark-mode');
    updatePointsDisplay();
    switchDashboard(`${currentUser.role}-dashboard`);
    updateAllDashboards();
    setTimeout(() => {
        const banner = document.getElementById('offer-banner');
        if(banner) {
            banner.style.display = 'block';
            banner.innerHTML = `🎉 Use code WELCOME20 for 20% off! <button onclick="document.getElementById('offer-banner').style.display='none'">✖</button>`;
            setTimeout(() => banner.style.display = 'none', 8000);
        }
    }, 2000);
}

function switchDashboard(dashboardId) {
    document.querySelectorAll('.dashboard-view').forEach(v => v.classList.remove('active'));
    document.getElementById(dashboardId).classList.add('active');
    document.querySelectorAll('.nav-links li').forEach(li => {
        li.classList.remove('active');
        if(li.dataset.target === dashboardId) li.classList.add('active');
    });
    const title = dashboardId.split('-')[0];
    document.getElementById('dashboard-title').innerText = title.charAt(0).toUpperCase() + title.slice(1) + ' Dashboard';
    document.getElementById('dashboard-subtitle').innerText = title === 'passenger' ? 'Manage your bus tickets and travel' : title === 'conductor' ? 'Manage passengers and verify tickets' : 'System overview and analytics';
}

function logout() {
    localStorage.removeItem('currentUser');
    currentUser = null;
    document.getElementById('login-screen').style.display = 'flex';
    document.getElementById('app-container').style.display = 'none';
}

function showRegisterForm() {
    document.getElementById('login-form').classList.remove('active');
    document.getElementById('register-form').classList.add('active');
}

function showLoginForm() {
    document.getElementById('register-form').classList.remove('active');
    document.getElementById('login-form').classList.add('active');
}

function toggleNotifications() {
    if(Notification.permission === 'granted') {
        showToast("Notifications enabled");
    } else {
        Notification.requestPermission();
    }
}

// ========== EVENT LISTENERS ==========
document.getElementById('login-form')?.addEventListener('submit', (e) => { e.preventDefault(); handleLogin(); });
document.getElementById('register-form')?.addEventListener('submit', (e) => { e.preventDefault(); handleRegister(); });
document.getElementById('show-register')?.addEventListener('click', (e) => { e.preventDefault(); showRegisterForm(); });
document.getElementById('show-login')?.addEventListener('click', (e) => { e.preventDefault(); showLoginForm(); });
document.getElementById('source')?.addEventListener('change', () => calculateFare());
document.getElementById('destination')?.addEventListener('change', () => calculateFare());
document.getElementById('chatbot-input')?.addEventListener('keypress', (e) => { if(e.key === 'Enter') sendChatMessage(); });

document.querySelectorAll('.role-option').forEach(opt => {
    opt.addEventListener('click', function() {
        document.querySelectorAll('.role-option').forEach(o => o.classList.remove('active'));
        this.classList.add('active');
    });
});

document.querySelectorAll('.nav-links li').forEach(li => {
    if(li.dataset?.target) {
        li.addEventListener('click', () => switchDashboard(li.dataset.target));
    }
});

// Card formatting
document.getElementById('card-number')?.addEventListener('input', function(e) {
    let value = e.target.value.replace(/\s/g, '');
    if(value.length > 0) value = value.match(new RegExp('.{1,4}', 'g')).join(' ');
    e.target.value = value;
});

document.getElementById('expiry-date')?.addEventListener('input', function(e) {
    let value = e.target.value.replace(/\D/g, '');
    if(value.length >= 2) value = value.substring(0, 2) + '/' + value.substring(2, 4);
    e.target.value = value;
});

// Initialize
if(localStorage.getItem('currentUser')) {
    currentUser = JSON.parse(localStorage.getItem('currentUser'));
    showApp();
}