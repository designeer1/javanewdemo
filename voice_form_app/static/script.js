document.addEventListener('DOMContentLoaded', function() {
    // Voice Recognition Setup
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    let recognition;
    let isListening = false;
    let currentFieldIndex = 0;
    let formFields = [];
    let speechSynthesis = window.speechSynthesis;
    let voiceAssistantActive = false;
    
    // DOM Elements
    const startVoiceBtn = document.getElementById('startVoiceBtn');
    const voiceAnimation = document.getElementById('voiceAnimation');
    const voiceForm = document.getElementById('voiceForm');
    const fieldVoiceBtns = document.querySelectorAll('.field-voice-btn');
    const clearFormBtn = document.getElementById('clearForm');
    const responseMessage = document.getElementById('responseMessage');
    const removeFieldBtns = document.querySelectorAll('.remove-field-btn');
    const cancelRemoveBtn = document.getElementById('cancelRemove');
    const removeForm = document.getElementById('removeForm');
    
    // Initialize voice recognition if available
    if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = 'en-US';
        
        recognition.onstart = function() {
            isListening = true;
            voiceAnimation.classList.remove('hidden');
            showMessage('Listening... Speak now', 'info');
        };
        
        recognition.onresult = function(event) {
            const transcript = event.results[0][0].transcript;
            processVoiceInput(transcript);
        };
        
        recognition.onerror = function(event) {
            console.error('Speech recognition error:', event.error);
            isListening = false;
            voiceAnimation.classList.add('hidden');
            showMessage('Voice recognition error. Please try again.', 'error');
            voiceAssistantActive = false;
        };
        
        recognition.onend = function() {
            isListening = false;
            voiceAnimation.classList.add('hidden');
        };
    } else {
        startVoiceBtn.disabled = true;
        startVoiceBtn.innerHTML = '<i class="fas fa-microphone-slash"></i> Voice Not Supported';
        showMessage('Voice recognition is not supported in your browser. Please use Chrome or Edge.', 'error');
    }
    
    // Load form fields from server
    function loadFormFields() {
        fetch('/get_form_fields')
            .then(response => response.json())
            .then(fields => {
                formFields = fields;
            })
            .catch(error => {
                console.error('Error loading form fields:', error);
            });
    }
    
    // Find first unfilled field (respects radio/checkbox)
    function findFirstUnfilledField() {
        for (let i = 0; i < formFields.length; i++) {
            const field = formFields[i];
            if (isFieldFilled(field)) continue;
            return i;
        }
        return -1; // All fields are filled
    }
    
    // Check if a field is filled based on its type
    function isFieldFilled(field) {
        if (field.type === 'checkbox') {
            const checkbox = document.getElementById(field.name);
            return checkbox && checkbox.checked;
        } else if (field.type === 'radio') {
            const radios = document.getElementsByName(field.name);
            for (let radio of radios) {
                if (radio.checked) return true;
            }
            return false;
        } else if (field.type === 'multicheckbox') {
            const checkboxes = document.querySelectorAll(`input[name="${field.name}[]"]:checked`);
            return checkboxes.length > 0;
        } else {
            const input = document.getElementById(field.name);
            return input && input.value.trim() !== '';
        }
    }
    
    // Start voice assistant
    startVoiceBtn.addEventListener('click', function() {
        if (!recognition) {
            showMessage('Voice recognition is not available.', 'error');
            return;
        }
        
        if (isListening) {
            recognition.stop();
            voiceAssistantActive = false;
            return;
        }
        
        if (!voiceAssistantActive) {
            currentFieldIndex = findFirstUnfilledField();
            if (currentFieldIndex === -1) {
                speakMessage("All fields are already filled. You can submit the form or clear it to start over.");
                showMessage('All fields are already filled. Submit or clear the form.', 'info');
                return;
            }
            voiceAssistantActive = true;
            startVoiceAssistant();
        } else {
            startVoiceAssistant();
        }
    });
    
    // Start voice assistant for current field
    function startVoiceAssistant() {
        if (currentFieldIndex < formFields.length) {
            const field = formFields[currentFieldIndex];
            
            // Skip already filled fields
            if (isFieldFilled(field)) {
                currentFieldIndex++;
                startVoiceAssistant();
                return;
            }
            
            speakQuestion(field);
            
            // Start listening for answer
            setTimeout(() => {
                recognition.start();
            }, 1500);
        } else {
            voiceAssistantActive = false;
            speakMessage("Thank you! All fields have been filled. Please review and submit the form.");
            showMessage('All fields filled! Please review and submit.', 'success');
        }
    }
    
    // Speak question based on field type
    function speakQuestion(field) {
        if (speechSynthesis.speaking) speechSynthesis.cancel();
        
        let text = `Please provide your ${field.label}`;
        if (field.type === 'radio' && field.options) {
            text = `Please select one option for ${field.label}: ${field.options.join(', ')}.`;
        } else if (field.type === 'checkbox') {
            text = `Please say yes or no for ${field.label}.`;
        } else if (field.type === 'multicheckbox' && field.options) {
            text = `Please select options for ${field.label}. You can say multiple options separated by 'and'. Options are: ${field.options.join(', ')}.`;
        }
        
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;
        speechSynthesis.speak(utterance);
    }
    
    // Process voice input based on current field type
    function processVoiceInput(transcript) {
        if (currentFieldIndex >= formFields.length) return;
        
        const field = formFields[currentFieldIndex];
        const inputLower = transcript.toLowerCase().trim();
        
        if (field.type === 'checkbox') {
            const checkbox = document.getElementById(field.name);
            if (checkbox) {
                if (inputLower.includes('yes') || inputLower.includes('true') || inputLower.includes('check')) {
                    checkbox.checked = true;
                    showMessage(`${field.label} set to Yes`, 'success');
                } else if (inputLower.includes('no') || inputLower.includes('false') || inputLower.includes('uncheck')) {
                    checkbox.checked = false;
                    showMessage(`${field.label} set to No`, 'success');
                } else {
                    // If unclear, repeat question
                    speakQuestion(field);
                    return;
                }
            }
        } 
        else if (field.type === 'radio' && field.options) {
            const radios = document.getElementsByName(field.name);
            let matched = false;
            for (let radio of radios) {
                if (inputLower.includes(radio.value.toLowerCase())) {
                    radio.checked = true;
                    matched = true;
                    showMessage(`${field.label} set to ${radio.value}`, 'success');
                    break;
                }
            }
            if (!matched) {
                // Try partial match
                for (let radio of radios) {
                    if (radio.value.toLowerCase().includes(inputLower) || inputLower.includes(radio.value.toLowerCase())) {
                        radio.checked = true;
                        matched = true;
                        showMessage(`${field.label} set to ${radio.value}`, 'success');
                        break;
                    }
                }
            }
            if (!matched) {
                speakQuestion(field);
                return;
            }
        }
        else if (field.type === 'multicheckbox' && field.options) {
            const checkboxes = document.querySelectorAll(`input[name="${field.name}[]"]`);
            // Uncheck all first
            checkboxes.forEach(cb => cb.checked = false);
            
            // Split by 'and', commas, etc.
            const parts = transcript.split(/\s+(?:and|&|,)\s+|\s*,\s*|\s+and\s+/i);
            let selected = [];
            parts.forEach(part => {
                const trimmed = part.trim().toLowerCase();
                for (let cb of checkboxes) {
                    if (cb.value.toLowerCase().includes(trimmed) || trimmed.includes(cb.value.toLowerCase())) {
                        cb.checked = true;
                        selected.push(cb.value);
                    }
                }
            });
            if (selected.length > 0) {
                showMessage(`${field.label} selected: ${selected.join(', ')}`, 'success');
            } else {
                // If nothing matched, repeat question
                speakQuestion(field);
                return;
            }
        }
        else {
            // Text-based fields
            const inputElement = document.getElementById(field.name);
            if (inputElement) {
                inputElement.value = transcript;
                if (field.name === 'date') formatDateInput(transcript, inputElement);
                else if (field.name === 'mobileno') formatPhoneInput(transcript, inputElement);
                showMessage(`${field.label} saved: ${transcript}`, 'success');
            }
        }
        
        // Move to next field
        currentFieldIndex++;
        setTimeout(() => startVoiceAssistant(), 500);
    }
    
    // Format date input (existing)
    function formatDateInput(dateString, inputElement) {
        const today = new Date();
        const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
        const dateMap = {
            'today': today.toISOString().split('T')[0],
            'tomorrow': tomorrow.toISOString().split('T')[0],
            'yesterday': new Date(today.setDate(today.getDate() - 1)).toISOString().split('T')[0]
        };
        const lower = dateString.toLowerCase();
        if (dateMap[lower]) inputElement.value = dateMap[lower];
    }
    
    // Format phone input (existing)
    function formatPhoneInput(phoneString, inputElement) {
        const numbers = phoneString.replace(/\D/g, '');
        if (numbers.length === 10) {
            inputElement.value = `(${numbers.substring(0,3)}) ${numbers.substring(3,6)}-${numbers.substring(6,10)}`;
        }
    }
    
    // Individual field voice buttons
    fieldVoiceBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const fieldName = this.dataset.field;
            const field = formFields.find(f => f.name === fieldName);
            if (!field || !recognition) return;
            
            if (voiceAssistantActive) {
                recognition.stop();
                voiceAssistantActive = false;
            }
            
            speakQuestion(field);
            
            setTimeout(() => {
                recognition.start();
                const originalOnResult = recognition.onresult;
                recognition.onresult = function(event) {
                    const transcript = event.results[0][0].transcript;
                    // Temporarily set current field to this one for processing
                    const savedIndex = currentFieldIndex;
                    currentFieldIndex = formFields.findIndex(f => f.name === fieldName);
                    processVoiceInput(transcript);
                    currentFieldIndex = savedIndex;
                    recognition.onresult = originalOnResult;
                };
            }, 1500);
        });
    });
    
    // Clear form
    if (clearFormBtn) {
        clearFormBtn.addEventListener('click', function() {
            if (confirm('Are you sure you want to clear all form fields?')) {
                voiceForm.reset();
                currentFieldIndex = 0;
                voiceAssistantActive = false;
                showMessage('Form cleared successfully.', 'success');
            }
        });
    }
    
    // Form submission (handles arrays for multicheckbox)
    if (voiceForm) {
        voiceForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            // Validate required fields
            let isValid = true;
            formFields.forEach(field => {
                if (!field.required) return;
                if (!isFieldFilled(field)) {
                    isValid = false;
                    // Highlight the field container
                    const container = document.querySelector(`[data-field-type="${field.type}"]`);
                    if (container) container.style.borderColor = 'var(--danger)';
                } else {
                    const container = document.querySelector(`[data-field-type="${field.type}"]`);
                    if (container) container.style.borderColor = '';
                }
            });
            
            if (!isValid) {
                showMessage('Please fill all required fields.', 'error');
                speakMessage('Please fill all required fields before submitting.');
                return;
            }
            
            // Collect form data
            const formData = {};
            formFields.forEach(field => {
                if (field.type === 'checkbox') {
                    const checkbox = document.getElementById(field.name);
                    formData[field.name] = checkbox ? checkbox.checked : false;
                } else if (field.type === 'radio') {
                    const selected = document.querySelector(`input[name="${field.name}"]:checked`);
                    formData[field.name] = selected ? selected.value : '';
                } else if (field.type === 'multicheckbox') {
                    const checked = document.querySelectorAll(`input[name="${field.name}[]"]:checked`);
                    formData[field.name] = Array.from(checked).map(cb => cb.value);
                } else {
                    const input = document.getElementById(field.name);
                    formData[field.name] = input ? input.value : '';
                }
            });
            
            // Submit to server
            fetch('/submit_form', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            })
            .then(response => response.json())
            .then(data => {
                showMessage('Form submitted successfully!', 'success');
                speakMessage('Your form has been submitted successfully.');
                setTimeout(() => {
                    voiceForm.reset();
                    currentFieldIndex = 0;
                    voiceAssistantActive = false;
                }, 2000);
            })
            .catch(error => {
                console.error('Error submitting form:', error);
                showMessage('Error submitting form. Please try again.', 'error');
            });
        });
    }
    
    // Manage form - field removal (fixed)
    if (removeFieldBtns) {
        removeFieldBtns.forEach(btn => {
            btn.addEventListener('click', function() {
                const fieldName = this.dataset.field;
                document.getElementById('removeFieldName').value = fieldName;
                removeForm.classList.remove('hidden');
                removeForm.scrollIntoView({ behavior: 'smooth' });
            });
        });
    }
    
    // Cancel removal
    if (cancelRemoveBtn) {
        cancelRemoveBtn.addEventListener('click', function() {
            removeForm.classList.add('hidden');
        });
    }
    
    // Drag and drop reordering (requires Sortable library)
    const fieldsList = document.getElementById('fieldsList');
    if (fieldsList && typeof Sortable !== 'undefined') {
        new Sortable(fieldsList, {
            animation: 150,
            handle: '.drag-handle',
            onEnd: function() {
                document.querySelectorAll('.field-item').forEach((item, index) => {
                    const fieldName = item.dataset.field;
                    const hiddenInput = item.querySelector('input[name="field_order[]"]');
                    if (hiddenInput) hiddenInput.value = fieldName;
                });
            }
        });
    }
    
    // Show message helper
    function showMessage(text, type = 'info') {
        responseMessage.textContent = text;
        responseMessage.className = 'response-message';
        if (type === 'success') responseMessage.classList.add('success');
        else if (type === 'error') responseMessage.classList.add('error');
        responseMessage.classList.remove('hidden');
        setTimeout(() => responseMessage.classList.add('hidden'), 5000);
    }
    
    // Speak message helper (used for feedback)
    function speakMessage(text) {
        if (speechSynthesis.speaking) speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;
        speechSynthesis.speak(utterance);
    }
    
    // Initialize
    if (startVoiceBtn) loadFormFields();
    
    // Reset voice assistant on manual input (including change events for radios/checkboxes)
    document.querySelectorAll('#voiceForm input, #voiceForm textarea, #voiceForm input[type=checkbox], #voiceForm input[type=radio]').forEach(input => {
        input.addEventListener('input', function() {
            const fieldName = this.name.replace('[]', ''); // handle multicheckbox
            const fieldIndex = formFields.findIndex(f => f.name === fieldName);
            if (fieldIndex !== -1 && fieldIndex <= currentFieldIndex) {
                currentFieldIndex = findFirstUnfilledField();
            }
        });
        // Also listen for change events (especially for radios/checkboxes)
        input.addEventListener('change', function() {
            const fieldName = this.name.replace('[]', '');
            const fieldIndex = formFields.findIndex(f => f.name === fieldName);
            if (fieldIndex !== -1 && fieldIndex <= currentFieldIndex) {
                currentFieldIndex = findFirstUnfilledField();
            }
        });
    });


    
});