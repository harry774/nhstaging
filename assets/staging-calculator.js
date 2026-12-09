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

    const roomRates = [
        [['Living room', 'Family room'], { 45: 550, 60: 650, 90: 750 }, 100],
        [['Breakfast area'], { 45: 250, 60: 300, 90: 350 }],
        [['Dining area'], { 45: 350, 60: 400, 90: 450 }, 100],
        [['Primary bedroom'], { 45: 250, 60: 300, 90: 350 }],
        [['Bedroom 1', 'Bedroom 2', 'Bedroom 3', 'Bedroom 4'], { 45: 200, 60: 250, 90: 300 }],
        [['Kitchen', 'Washroom'], { 45: 0, 60: 0, 90: 0 }],
        [['Hallways', 'Entryway'], { 45: 50, 60: 50, 90: 50 }],
    ];

    const rooms = roomRates.flatMap(([names, rates, luxurySurcharge = 50]) => names.map(name => {
        const label = document.createElement('label');
        label.className = 'estimate-choice';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        label.append(checkbox, name);
        roomGrid.append(label);
        return { name, rates, checkbox, luxurySurcharge };
    }));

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

    function clearAttachment() {
        quoteForm.elements.staging_estimate.value = '';
        quoteForm.elements.property_type.value = '';
        attachmentDetails.textContent = '';
        attachment.hidden = true;
    }

    for (const button of form.querySelectorAll('[data-package]')) {
        button.addEventListener('click', () => {
            selectedPackage = button.dataset.package;
            packageName.textContent = `${selectedPackage} staging`;
            showStep('details');
        });
    }
    for (const button of form.querySelectorAll('[data-estimate-back]')) {
        button.addEventListener('click', () => {
            clearAttachment();
            quoteForm.hidden = true;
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
        const sizeSurcharge = Number(propertySize.value) * 50;
        const date = dateFormat.format(form.elements.staging_date.valueAsDate);
        const luxury = selectedPackage === 'Luxury';
        const price = currency.format(roomsToStage.reduce((sum, room) =>
            sum + room.rates[duration] + sizeSurcharge + (luxury ? room.luxurySurcharge : 0), 0));
        const fields = [
            ['Package', selectedPackage],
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
        quoteForm.elements.staging_estimate.value = [
            'Home staging estimate',
            ...estimate.fields.map(([name, value]) => `${name}: ${value}`),
            `Total (all charges included): ${estimate.price} CAD`,
        ].join('\n');
        quoteForm.elements.property_type.value = estimate.propertyType;
        quoteForm.elements.email.value = estimateEmail.value;
        attachmentDetails.textContent = `${selectedPackage} · ${estimate.date} · ${estimate.price} CAD`;
        attachment.hidden = false;
        document.getElementById('q-success').classList.add('hidden');
        document.getElementById('q-error').classList.add('hidden');
        quoteForm.hidden = false;
        quoteForm.scrollIntoView({ block: 'start' });
        quoteForm.elements.fname.focus({ preventScroll: true });
    });

    estimateEmail.addEventListener('keydown', event => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        quoteButton.click();
    });
    quoteForm.elements.email.addEventListener('input', () => {
        estimateEmail.value = quoteForm.elements.email.value;
    });
    document.getElementById('quote-attachment-remove').addEventListener('click', () => {
        clearAttachment();
        quoteForm.hidden = true;
        quoteButton.focus();
    });
    quoteForm.addEventListener('reset', () => {
        estimateEmail.value = '';
        clearAttachment();
    });

    form.hidden = false;
})();
