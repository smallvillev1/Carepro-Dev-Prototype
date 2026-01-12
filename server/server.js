const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

// Mock Data for Care Services
const services = [
    { id: 1, name: 'Daily Home Care', icon: '🏠', description: 'Daily assistance with household tasks and personal care.', basePrice: 2500 },
    { id: 2, name: 'Childcare & Nanny', icon: '👶', description: 'Professional care for infants and children of all ages.', basePrice: 3000 },
    { id: 3, name: 'Adult/Elderly Care', icon: '👴', description: 'Compassionate support for seniors and dependent adults.', basePrice: 3500 },
    { id: 4, name: 'Postpartum Care (Non-Medical)', icon: '🤱', description: 'Support for new mothers and babies during the postnatal period.', basePrice: 4000 },
    { id: 5, name: 'Post-Surgery Recovery', icon: '🛌', description: 'Assistance with recovery and daily tasks after medical procedures.', basePrice: 5000 },
    { id: 6, name: 'Postpartum Care (Medical)', icon: '🩺', description: 'Specialized medical assistance for mothers recovering from birth.', basePrice: 6000 },
    { id: 7, name: 'Medical Home Care', icon: '🏥', description: 'Professional nursing and medical assisted care at home.', basePrice: 7000 },
    { id: 8, name: 'Domestic Support', icon: '🧼', description: 'Cleaning, cooking, and general home organization services.', basePrice: 2000 },
    { id: 9, name: 'Pet Care', icon: '🐕', description: 'Reliable walking, feeding, and sitting for your pets.', basePrice: 1500 }
];

// Middleware to parse JSON bodies
app.use(express.json());

// Mock Data for Caregivers
const caregivers = [
    {
        id: 101,
        name: 'Amina Yusuf',
        role: 'Professional Elderly Care & Nursing Assistant',
        services: [1, 2, 4],
        rating: 4.9,
        hourlyRate: 3500,
        verified: true,
        level: 2,
        email: 'amina@carepro.com',
        imageUrl: 'https://placehold.co/100x100/0047AB/FFF?text=AY',
        coverImage: 'https://placehold.co/600x400/0047AB/FFF?text=Elderly+Care+Service'
    },
    {
        id: 102,
        name: 'Grace Okoro',
        role: 'Compassionate Elderly Care & Domestic Support',
        services: [1, 8],
        rating: 4.7,
        hourlyRate: 2500,
        verified: true,
        level: 1,
        email: 'grace@carepro.com',
        imageUrl: 'https://placehold.co/100x100/00A86B/FFF?text=GO',
        coverImage: 'https://placehold.co/600x400/00A86B/FFF?text=Home+Support+Care'
    },
    {
        id: 103,
        name: 'Chioma Adebayo',
        role: 'Expert Childcare & Nanny Services for All Ages',
        services: [3],
        rating: 4.8,
        hourlyRate: 2000,
        verified: true,
        level: 2,
        email: 'chioma@carepro.com',
        imageUrl: 'https://placehold.co/100x100/FFAD33/FFF?text=CA',
        coverImage: 'https://placehold.co/600x400/FFAD33/FFF?text=Loving+Childcare'
    },
    {
        id: 104,
        name: 'Dr. Samuel Emeka',
        role: 'Specialized Physiotherapy & Post-Surgery Recovery',
        services: [7, 4],
        rating: 5.0,
        hourlyRate: 8000,
        verified: true,
        level: 2,
        email: 'samuel@carepro.com',
        imageUrl: 'https://placehold.co/100x100/663399/FFF?text=SE',
        coverImage: 'https://placehold.co/600x400/663399/FFF?text=Physiotherapy+Session'
    },
    {
        id: 105,
        name: 'Fatima Bello',
        role: 'Dedicated Special Needs & Infant Care Specialist',
        services: [3, 5],
        rating: 4.9,
        hourlyRate: 4000,
        verified: true,
        level: 1,
        email: 'fatima@carepro.com',
        imageUrl: 'https://placehold.co/100x100/FF69B4/FFF?text=FB',
        coverImage: 'https://placehold.co/600x400/FF69B4/FFF?text=Specialized+Care'
    }
];

// Mock In-Memory Bookings
const bookings = [];

// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, '../public')));

// Health check API
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date() });
});

// Mock Data: Reviews (In-memory)
const reviews = [];

// Mock Data: Gigs (Service Listings)
const gigs = [
    { id: 1, caregiverId: 101, serviceId: 1, title: 'Experienced Elderly Care Assistant', description: 'Compassionate care for seniors including medication reminders and companionship.', price: 2500, unit: 'hr' },
    { id: 2, caregiverId: 102, serviceId: 2, title: 'Certified Nanny for Toddlers', description: 'Fun and educational childcare for kids aged 2-5.', price: 3000, unit: 'hr' },
    { id: 3, caregiverId: 103, serviceId: 3, title: 'Post-Surgery Recovery Support', description: 'Assistance with mobility and daily tasks after surgery.', price: 4000, unit: 'hr' }
];

// Mock Data: Messages
const messages = [
    { id: 1, senderId: 'amina@carepro.com', receiverId: 'demo@carepro.com', text: 'Hello, I saw your interest in elderly care. How can I help?', timestamp: new Date() },
    { id: 2, senderId: 'demo@carepro.com', receiverId: 'amina@carepro.com', text: 'Hi Amina, yes my father needs some help daily.', timestamp: new Date() }
];

// Mock Data: Notifications
const notifications = [
    { id: 1, userId: 'demo@carepro.com', type: 'booking', title: 'Booking Confirmed', message: 'Your booking with Amina Yusuf has been confirmed', read: false, timestamp: new Date(Date.now() - 3600000) },
    { id: 2, userId: 'demo@carepro.com', type: 'message', title: 'New Message', message: 'Amina Yusuf sent you a message', read: false, timestamp: new Date(Date.now() - 7200000) },
    { id: 3, userId: 'amina@carepro.com', type: 'booking', title: 'New Booking Request', message: 'You have a new booking request', read: false, timestamp: new Date(Date.now() - 1800000) },
    { id: 4, userId: 'amina@carepro.com', type: 'message', title: 'New Message', message: 'A client sent you a message', read: true, timestamp: new Date(Date.now() - 86400000) }
];

// --- API Routes ---

// Messaging API
app.get('/api/messages', (req, res) => {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: 'User ID required' });

    // Return messages where user is sender or receiver
    const userMessages = messages.filter(m => m.senderId == userId || m.receiverId == userId);
    res.json(userMessages);
});

app.post('/api/messages', (req, res) => {
    const { senderId, receiverId, text } = req.body;
    if (!senderId || !receiverId || !text) {
        return res.status(400).json({ error: 'Missing message fields' });
    }

    const newMessage = {
        id: messages.length + 1,
        senderId,
        receiverId,
        text,
        timestamp: new Date()
    };
    messages.push(newMessage);
    res.status(201).json(newMessage);
});

// Notifications API
app.get('/api/notifications', (req, res) => {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: 'User ID required' });

    // Return notifications for this user
    const userNotifications = notifications.filter(n => n.userId === userId);
    res.json(userNotifications);
});

app.patch('/api/notifications/:id/read', (req, res) => {
    const { id } = req.params;
    const notification = notifications.find(n => n.id == id);

    if (!notification) {
        return res.status(404).json({ error: 'Notification not found' });
    }

    notification.read = true;
    res.json(notification);
});

app.patch('/api/notifications/mark-all-read', (req, res) => {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: 'User ID required' });

    notifications.forEach(n => {
        if (n.userId === userId) {
            n.read = true;
        }
    });

    res.json({ success: true, message: 'All notifications marked as read' });
});



// Get All Gigs (Marketplace)
app.get('/api/gigs', (req, res) => {
    // Optional filtering by serviceId
    const { serviceId } = req.query;
    if (serviceId) {
        return res.json(gigs.filter(g => g.serviceId === parseInt(serviceId)));
    }
    res.json(gigs);
});

// Create a Gig (Caregiver)
app.post('/api/gigs', (req, res) => {
    const { caregiverId, serviceId, title, description, price, unit } = req.body;

    if (!caregiverId || !title || !price) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    const newGig = {
        id: gigs.length + 1,
        caregiverId: parseInt(caregiverId),
        serviceId: parseInt(serviceId),
        title,
        description,
        price,
        unit: unit || 'hr'
    };

    gigs.push(newGig);
    console.log('New Gig Created:', newGig);
    res.status(201).json(newGig);
});

// Get My Gigs (Caregiver)
app.get('/api/caregiver/gigs', (req, res) => {
    // In a real app, rely on session/token. Here, trust a query param for mock.
    const { caregiverId } = req.query;
    if (!caregiverId) return res.status(400).json({ error: 'Missing caregiverId' });

    const myGigs = gigs.filter(g => g.caregiverId === parseInt(caregiverId));
    res.json(myGigs);
});

// Get all services
app.get('/api/services', (req, res) => {
    res.json(services);
});

// Get caregivers (with optional filtering)
app.get('/api/caregivers', (req, res) => {
    const { serviceId } = req.query;

    if (serviceId) {
        const filtered = caregivers.filter(c => c.services.includes(parseInt(serviceId)));
        return res.json(filtered);
    }

    res.json(caregivers);
});

// Create a Booking
app.post('/api/bookings', (req, res) => {
    const { caregiverId, customerName, date, bookingTime, notes } = req.body;

    if (!caregiverId || !customerName || !date) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    const newBooking = {
        id: bookings.length + 1,
        caregiverId,
        customerName,
        date,
        bookingTime,
        notes,
        status: 'Confirmed',
        createdAt: new Date()
    };

    res.status(201).json(newBooking);
});

// Caregiver Signup
app.post('/api/caregivers/signup', (req, res) => {
    const { name, role, email } = req.body;
    if (!name || !role || !email) {
        return res.status(400).json({ error: 'Missing fields' });
    }

    const newCaregiver = {
        id: caregivers.length + 101, // Simple ID generation
        name,
        role,
        services: [], // Default no services until setup
        rating: 0,
        hourlyRate: 0,
        verified: false,
        email,
        imageUrl: 'https://placehold.co/150x150/CCCCCC/FFF?text=NEW'
    };

    caregivers.push(newCaregiver);
    console.log('New Caregiver Signed Up:', newCaregiver);
    res.status(201).json(newCaregiver);
});

// Get Available Jobs (from Bookings)
app.get('/api/caregiver/jobs', (req, res) => {
    // In a real app, this would filter by caregiver ID or proximity
    res.json(bookings);
});

// Submit a Review
app.post('/api/reviews', (req, res) => {
    const { caregiverId, rating, comment, customerName } = req.body;

    if (!caregiverId || !rating) {
        return res.status(400).json({ error: 'Missing rating or caregiver ID' });
    }

    // Find caregiver and update rating (simple average)
    const caregiver = caregivers.find(c => c.id === parseInt(caregiverId));
    if (caregiver) {
        // Mock updating the average (in reality would store individual reviews)
        const currentRating = caregiver.rating;
        // Simple mock formula: move rating 10% towards new rating
        const newRating = (currentRating * 0.9) + (rating * 0.1);
        caregiver.rating = parseFloat(newRating.toFixed(1));
    }

    console.log(`Review received for Caregiver ${caregiverId}: ${rating} stars.`);
    res.status(201).json({ message: 'Review submitted', newRating: caregiver ? caregiver.rating : 0 });
});

// Get Client Bookings (Mock)
app.get('/api/client/bookings', (req, res) => {
    // Return all bookings for prototype simplicity
    res.json(bookings);
});

// Mock Data: Job Briefs (Requests)
const briefs = [];

// Mock Data: Favorites (Saved Caregivers)
// Format: { userId: 'email', caregiverId: 101 }
const favorites = [];


// Fallback for SPA routing if needed (optional for now)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// --- API Routes (Continued) ---

// Job Briefs (Requests) API
app.get('/api/requests', (req, res) => {
    const { userId } = req.query;
    if (userId) {
        return res.json(briefs.filter(b => b.userId === userId));
    }
    res.json(briefs);
});

app.post('/api/requests', (req, res) => {
    const { userId, title, description, category, budget } = req.body;
    if (!userId || !title) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    const newBrief = {
        id: briefs.length + 1,
        userId,
        title,
        description,
        category,
        budget,
        createdAt: new Date(),
        status: 'Open'
    };
    briefs.push(newBrief);
    res.status(201).json(newBrief);
});

// Favorites API
app.get('/api/favorites', (req, res) => {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: 'User ID required' });

    // Get full caregiver details for favorites
    const userFabIds = favorites.filter(f => f.userId === userId).map(f => f.caregiverId);
    const fabCaregivers = caregivers.filter(c => userFabIds.includes(c.id));

    res.json(fabCaregivers);
});

app.post('/api/favorites', (req, res) => {
    const { userId, caregiverId } = req.body;
    if (!userId || !caregiverId) return res.status(400).json({ error: 'Missing fields' });

    const existingIndex = favorites.findIndex(f => f.userId === userId && f.caregiverId === parseInt(caregiverId));

    if (existingIndex > -1) {
        // Remove if exists (Toggle off)
        favorites.splice(existingIndex, 1);
        res.json({ saved: false });
    } else {
        // Add if not exists (Toggle on)
        favorites.push({ userId, caregiverId: parseInt(caregiverId) });
        res.json({ saved: true });
    }
});

// Updated Client Metrics API
app.get('/api/client/metrics', (req, res) => {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: 'User ID required' });

    // Mock metrics data
    const activeOrders = bookings.filter(b => b.customerEmail === userId && b.status !== 'completed').length;
    const unreadMessages = messages.filter(m => m.receiverId === userId && !m.read).length;

    // Real count of favorites
    const savedCaregivers = favorites.filter(f => f.userId === userId).length;

    // Real count of requests
    const totalRequests = briefs.filter(b => b.userId === userId).length;

    res.json({
        activeOrders,
        unreadMessages,
        savedCaregivers,
        totalRequests
    });
});


app.listen(PORT, () => {
    console.log(`CarePro server running on http://localhost:${PORT}`);
});
