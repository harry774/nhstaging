(() => {
    const form = document.getElementById('staging-estimator');
    const roomGrid = document.getElementById('estimate-rooms');
    const roomError = document.getElementById('estimate-room-error');
    const steps = [...form.querySelectorAll('[data-estimate-step]')];
    const progress = form.querySelectorAll('.estimate-progress li');
    const detailsStep = form.querySelector('[data-estimate-step="details"]');
    const packageName = document.getElementById('estimate-package-name');
    const summary = document.getElementById('estimate-review');
    const total = document.getElementById('estimate-total');
    const estimateEmail = document.getElementById('estimate-email');
    const quoteButton = document.getElementById('estimate-to-quote');
    const quoteForm = document.getElementById('quote-form');
    const attachment = document.getElementById('quote-attachment');
    const attachmentDetails = document.getElementById('quote-attachment-details');
    const currency = new Intl.NumberFormat('en-CA', {
        style: 'currency', currency: 'CAD', maximumFractionDigits: 0,
    });
    const dateFormat = new Intl.DateTimeFormat('en-CA', { dateStyle: 'long', timeZone: 'UTC' });
    let selectedPackage;
    let estimate;

    // Standard CAD rates for 45, 60 and 90 days, respectively.
    const standard = {
        'Living room': [450, 500, 550],
        'Family room': [400, 500, 550],
        'Dining room': [350, 500, 500],
        'Breakfast area': [200, 200, 200],
        'Master bedroom': [200, 350, 500],
        'Bedroom 2': [175, 250, 300],
        'Bedroom 3': [175, 250, 300],
        'Bedroom 4': [175, 200, 250],
        'Bedroom 5': [175, 200, 250],
        'Kitchen': [0, 0, 0],
        'Office / Den': [150, 150, 150],
        'Entryway': [0, 0, 0],
        'Bathrooms': [0, 0, 0],
        'Basement sitting area': [250, 300, 325],
    };
    const detached = {
        ...standard,
        'Living room': [450, 500, 600],
        'Family room': [450, 500, 500],
        'Dining room': [350, 400, 500],
        'Bedroom 2': [175, 250, 350],
        'Bedroom 3': [175, 250, 350],
        'Office / Den': [150, 150, 200],
    };
    const largeDetached = {
        ...detached,
        'Living room': [500, 550, 650],
        'Family room': [450, 550, 550],
        'Dining room': [400, 400, 500],
        'Breakfast area': [100, 200, 200],
        'Master bedroom': [300, 350, 500],
        'Bedroom 2': [150, 300, 350],
        'Bedroom 3': [150, 300, 350],
        'Bedroom 4': [200, 200, 250],
        'Bedroom 5': [200, 200, 250],
        'Office / Den': [150, 200, 200],
    };

    const luxuryBasement = [400, 450, 500];

    function getRange(type, size, duration, selectedRooms) {
        let rates = standard;
        if (type === 'detached') {
            if (size === 'over3000') return null;
            rates = Number(size) <= 2000 ? detached : largeDetached;
        }
        const column = ['45', '60', '90'].indexOf(duration);
        const luxury = selectedPackage === 'Luxury';
        const base = selectedRooms.reduce((sum, room) => {
            if (luxury && room.name === 'Basement sitting area') return sum + luxuryBasement[column];
            return sum + rates[room.name][column] + (luxury ? 50 : 0);
        }, 0);
        return `${currency.format(base)}–${currency.format(base + 150)}`;
    }

    const rooms = Object.keys(standard).map(name => {
        const label = document.createElement('label');
        label.className = 'estimate-choice';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        label.append(checkbox, name);
        roomGrid.append(label);
        return { name, checkbox };
    });

    const occupiedDetails = document.getElementById('occupied-details');
    const messageLabel = document.querySelector('label[for="q-msg"]');
    for (const option of form.elements.property_type.options) {
        quoteForm.elements.property_type.append(option.cloneNode(true));
    }

    function showStep(name) {
        const active = steps.find(step => step.dataset.estimateStep === name);
        steps.forEach((step, index) => {
            step.hidden = step !== active;
            if (step.hidden) progress[index].removeAttribute('aria-current');
            else progress[index].setAttribute('aria-current', 'step');
        });
        detailsStep.disabled = detailsStep !== active;
        estimateEmail.disabled = name !== 'summary';
        active.querySelector('h3').focus({ preventScroll: true });
        form.scrollIntoView({ block: 'start' });
    }

    function renderEstimate(fields, price) {
        summary.replaceChildren(...fields.map(([name, value]) => {
            const row = document.createElement('div');
            const label = document.createElement('dt');
            label.textContent = name;
            const detail = document.createElement('dd');
            detail.textContent = value;
            row.append(label, detail);
            return row;
        }));
        total.value = price || '';
        total.hidden = !price;
        document.getElementById('estimate-cad').hidden = !price;
        document.getElementById('estimate-heading').textContent = price
            ? 'Your estimated staging cost'
            : 'Detached homes above 3,000 sq. ft. need a custom quote';
        showStep('summary');
    }

    function openInquiry(occupied) {
        occupiedDetails.hidden = !occupied;
        occupiedDetails.disabled = !occupied;
        quoteForm.elements.message.required = occupied;
        messageLabel.textContent = occupied ? 'Occupied staging requirements *' : 'Additional Details';
        document.getElementById('quote-heading').textContent = occupied ? 'Message Us' : 'Request This Quote';
        document.getElementById('q-btn-label').textContent = occupied ? 'Send Message' : 'Send Quote Request';
        document.getElementById('quote-attachment-remove').textContent = occupied ? 'Back to Packages' : 'Back to Estimate';
        document.getElementById('q-success').classList.add('hidden');
        document.getElementById('q-error').classList.add('hidden');
        attachment.hidden = false;
        quoteForm.hidden = false;
        loadQuoteCaptcha();
        quoteForm.scrollIntoView({ block: 'start' });
        quoteForm.elements.fname.focus({ preventScroll: true });
    }

    function closeInquiry() {
        const email = quoteForm.elements.email.value;
        quoteForm.reset();
        if (occupiedDetails.disabled) estimateEmail.value = email;
        quoteForm.hidden = true;
        form.hidden = false;
    }

    const occupiedButton = document.getElementById('occupied-inquiry');
    occupiedButton.addEventListener('click', () => {
        form.hidden = true;
        document.getElementById('quote-context').textContent = 'Occupied staging inquiry';
        attachmentDetails.textContent = 'Tell us which rooms need staging and which furnishings you’d like to use.';
        openInquiry(true);
    });

    for (const button of form.querySelectorAll('[data-package]')) {
        button.addEventListener('click', () => {
            selectedPackage = button.dataset.package;
            packageName.textContent = `${selectedPackage} staging`;
            showStep('details');
        });
    }
    for (const button of form.querySelectorAll('[data-estimate-back]')) {
        button.addEventListener('click', () => {
            if (!quoteForm.hidden) closeInquiry();
            showStep(button.dataset.estimateBack);
        });
    }
    roomGrid.addEventListener('change', () => {
        if (roomGrid.querySelector('input:checked')) roomError.hidden = true;
    });

    form.addEventListener('submit', event => {
        event.preventDefault();
        if (detailsStep.hidden) return;
        const duration = form.elements.duration.value;
        const roomsToStage = rooms.filter(room => room.checkbox.checked);
        if (!roomsToStage.length) {
            roomError.hidden = false;
            rooms[0].checkbox.focus();
            return;
        }

        const propertyType = form.elements.property_type;
        const propertySize = form.elements.property_size;
        const date = dateFormat.format(form.elements.staging_date.valueAsDate);
        const price = getRange(propertyType.value, propertySize.value, duration, roomsToStage);
        const fields = [
            ['Package', `Vacant · ${selectedPackage}`],
            ['Property type', propertyType.selectedOptions[0].textContent],
            ['Property size', propertySize.selectedOptions[0].textContent],
            ['Preferred staging date', date],
            ['Staging duration', `${duration} days`],
            ['Rooms and areas', roomsToStage.map(room => room.name).join(', ')],
        ];
        estimate = { propertyType: propertyType.value, fields, price, date };
        renderEstimate(fields, price);
    });

    quoteButton.addEventListener('click', () => {
        if (!estimateEmail.reportValidity()) return;
        const range = estimate.price ? `${estimate.price} CAD` : 'Custom quote required';
        quoteForm.elements.staging_estimate.value = [
            'Vacant staging inquiry',
            ...estimate.fields.map(([name, value]) => `${name}: ${value}`),
            `Estimated cost: ${range}`,
        ].join('\n');
        quoteForm.elements.property_type.value = estimate.propertyType;
        quoteForm.elements.email.value = estimateEmail.value;
        document.getElementById('quote-context').textContent = 'Vacant staging details attached';
        attachmentDetails.textContent = `${selectedPackage} · ${estimate.date} · ${range}`;
        openInquiry(false);
    });

    estimateEmail.addEventListener('keydown', event => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        quoteButton.click();
    });
    quoteForm.elements.email.addEventListener('input', () => {
        if (occupiedDetails.disabled) estimateEmail.value = quoteForm.elements.email.value;
    });
    document.getElementById('quote-attachment-remove').addEventListener('click', () => {
        const occupied = !occupiedDetails.disabled;
        closeInquiry();
        if (occupied) {
            showStep('package');
            occupiedButton.focus({ preventScroll: true });
        } else {
            quoteButton.focus();
        }
    });
    quoteForm.addEventListener('reset', () => {
        estimateEmail.value = '';
        attachment.hidden = occupiedDetails.disabled;
    });

    form.hidden = false;
})();
