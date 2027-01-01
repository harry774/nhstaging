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

    // Standard CAD rates by upper size limit. Each group covers 45, 60 and 90 days.
    const sizeLimits = ['1000', '2000', '3000'];
    const standard = {
        'Living room': [[400, 450, 500], [500, 550, 600], [500, 600, 650]],
        'Family room': [[350, 350, 400], [450, 550, 550], [450, 550, 550]],
        'Dining room': [[300, 300, 350], [400, 450, 550], [400, 450, 500]],
        'Breakfast area': [[200, 100, 200], [200, 200, 200], [100, 200, 200]],
        'Master bedroom': [[200, 200, 250], [250, 400, 550], [300, 350, 500]],
        'Bedroom 2': [[150, 150, 200], [225, 300, 400], [150, 300, 350]],
        'Bedroom 3': [[150, 150, 200], [175, 250, 350], [150, 300, 350]],
        'Bedroom 4': [[150, 150, 200], [175, 200, 250], [200, 200, 250]],
        'Bedroom 5': [[150, 150, 200], [225, 250, 300], [200, 200, 250]],
        'Kitchen': [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
        'Office / Den': [[100, 200, 200], [100, 150, 200], [150, 200, 200]],
        'Entryway': [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
        'Bathrooms': [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
        'Basement sitting area': [[200, 250, 350], [350, 400, 450], [400, 450, 500]],
    };

    function getRange(size, duration, selectedRooms) {
        const band = sizeLimits.indexOf(size);
        const column = ['45', '60', '90'].indexOf(duration);
        const extra = selectedPackage === 'Luxury' ? 50 : 0;
        const base = selectedRooms.reduce((sum, room) => sum + standard[room.name][band][column] + extra, 0);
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

    const propertyDetails = document.getElementById('inquiry-property');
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
        total.value = price;
        showStep('summary');
    }

    function openInquiry(mode) {
        const custom = mode === 'custom';
        const occupied = mode === 'occupied';
        quoteForm.dataset.mode = mode;
        propertyDetails.hidden = propertyDetails.disabled = mode === 'estimate';
        document.getElementById('occupancy-field').hidden = !custom;
        quoteForm.elements.occupancy.disabled = !custom;
        quoteForm.elements.square_footage.min = custom ? '3001' : '1';
        quoteForm.elements.square_footage.placeholder = custom ? 'e.g. 3500' : 'e.g. 1800';
        quoteForm.elements.phone.required = custom;
        document.querySelector('label[for="q-phone"]').textContent = custom ? 'Phone Number *' : 'Phone Number';
        quoteForm.elements.message.required = occupied;
        messageLabel.textContent = occupied ? 'Occupied staging requirements *' : 'Additional Details';
        document.getElementById('quote-heading').textContent = custom ? 'Contact Us' : occupied ? 'Message Us' : 'Request This Quote';
        document.getElementById('q-btn-label').textContent = occupied ? 'Send Message' : 'Send Quote Request';
        document.getElementById('quote-attachment-remove').textContent = custom ? 'Back to Property Details' : occupied ? 'Back to Packages' : 'Back to Estimate';
        document.getElementById('q-success').classList.add('hidden');
        document.getElementById('q-error').classList.add('hidden');
        attachment.hidden = false;
        quoteForm.hidden = false;
        loadQuoteCaptcha();
        quoteForm.scrollIntoView({ block: 'start' });
        const firstField = propertyDetails.disabled ? quoteForm.elements.fname : quoteForm.elements.property_address;
        firstField.focus({ preventScroll: true });
    }

    function closeInquiry() {
        const email = quoteForm.elements.email.value;
        quoteForm.reset();
        if (propertyDetails.disabled) estimateEmail.value = email;
        quoteForm.hidden = true;
        form.hidden = false;
    }

    const sizeSelect = form.elements.property_size;
    function openCustomQuote() {
        form.hidden = true;
        document.getElementById('quote-context').textContent = 'Personalised quote needed';
        attachmentDetails.textContent = 'For properties over 3,000 sq. ft., please share your details so we can prepare a personalised quote.';
        quoteForm.elements.property_type.value = form.elements.property_type.value;
        quoteForm.elements.email.value = estimateEmail.value;
        quoteForm.dataset.package = selectedPackage;
        openInquiry('custom');
    }
    sizeSelect.addEventListener('change', () => {
        if (sizeSelect.value === 'over3000') openCustomQuote();
    });

    const occupiedButton = document.getElementById('occupied-inquiry');
    occupiedButton.addEventListener('click', () => {
        form.hidden = true;
        document.getElementById('quote-context').textContent = 'Occupied staging inquiry';
        attachmentDetails.textContent = 'Tell us which rooms need staging and which furnishings you’d like to use.';
        openInquiry('occupied');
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
        if (sizeSelect.value === 'over3000') return openCustomQuote();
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
        const price = getRange(propertySize.value, duration, roomsToStage);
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
        window.gtag?.('event', 'staging_estimate_shown');
    });

    quoteButton.addEventListener('click', () => {
        if (!estimateEmail.reportValidity()) return;
        const range = `${estimate.price} CAD`;
        quoteForm.elements.staging_estimate.value = [
            'Vacant staging inquiry',
            ...estimate.fields.map(([name, value]) => `${name}: ${value}`),
            `Estimated cost: ${range}`,
        ].join('\n');
        quoteForm.elements.property_type.value = estimate.propertyType;
        quoteForm.elements.email.value = estimateEmail.value;
        document.getElementById('quote-context').textContent = 'Vacant staging details attached';
        attachmentDetails.textContent = `${selectedPackage} · ${estimate.date} · ${range}`;
        openInquiry('estimate');
    });

    estimateEmail.addEventListener('keydown', event => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        quoteButton.click();
    });
    quoteForm.elements.email.addEventListener('input', () => {
        if (propertyDetails.disabled) estimateEmail.value = quoteForm.elements.email.value;
    });
    document.getElementById('quote-attachment-remove').addEventListener('click', () => {
        const mode = quoteForm.dataset.mode;
        closeInquiry();
        if (mode === 'custom') {
            sizeSelect.value = '';
            showStep('details');
            sizeSelect.focus({ preventScroll: true });
        } else if (mode === 'occupied') {
            showStep('package');
            occupiedButton.focus({ preventScroll: true });
        } else {
            quoteButton.focus();
        }
    });
    quoteForm.addEventListener('reset', () => {
        estimateEmail.value = '';
        attachment.hidden = propertyDetails.disabled;
    });

    form.hidden = false;
})();
