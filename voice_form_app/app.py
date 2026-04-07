from flask import Flask, render_template, request, jsonify, redirect, url_for
import json
import os
from datetime import datetime

app = Flask(__name__)

FORM_FILE = 'forms.json'

def init_default_fields():
    default_fields = [
        {"name": "name", "label": "Name", "type": "text", "required": True},
        {"name": "mobileno", "label": "Mobile Number", "type": "tel", "required": True},
        {"name": "address", "label": "Address", "type": "text", "required": True},
        {"name": "problem", "label": "Problem Description", "type": "textarea", "required": True},
        {"name": "date", "label": "Date", "type": "date", "required": True}
    ]
    save_form_fields(default_fields)
    return default_fields

def load_form_fields():
    if not os.path.exists(FORM_FILE):
        return init_default_fields()
    with open(FORM_FILE, 'r') as f:
        return json.load(f)

def save_form_fields(fields):
    with open(FORM_FILE, 'w') as f:
        json.dump(fields, f, indent=2)

@app.route('/')
def index():
    fields = load_form_fields()
    now = datetime.now()
    return render_template('index.html', fields=fields, now=now)

@app.route('/manage', methods=['GET', 'POST'])
def manage_form():
    fields = load_form_fields()
    
    if request.method == 'POST':
        action = request.form.get('action')
        
        if action == 'add':
            field_type = request.form['field_type']
            new_field = {
                "name": request.form['field_name'].lower().replace(' ', '_'),
                "label": request.form['field_label'],
                "type": field_type,
                "required": request.form.get('required') == 'on'
            }
            # Add options if type is radio or multicheckbox
            if field_type in ('radio', 'multicheckbox'):
                options_text = request.form.get('field_options', '')
                # Split by newline, strip, remove empty
                options = [opt.strip() for opt in options_text.split('\n') if opt.strip()]
                new_field['options'] = options
            fields.append(new_field)
            save_form_fields(fields)
            
        elif action == 'remove':
            field_name = request.form.get('field_name')
            fields = [f for f in fields if f['name'] != field_name]
            save_form_fields(fields)
            
        elif action == 'reorder':
            order = request.form.getlist('field_order[]')
            fields_dict = {f['name']: f for f in fields}
            fields = [fields_dict[name] for name in order if name in fields_dict]
            save_form_fields(fields)
        
        return redirect(url_for('manage_form'))
    
    return render_template('manage_form.html', fields=fields)

@app.route('/submit_form', methods=['POST'])
def submit_form():
    data = request.get_json()
    # Here you can save the form data to a database
    print("Form submitted:", data)
    return jsonify({"status": "success", "message": "Form submitted successfully"})

@app.route('/get_form_fields')
def get_form_fields():
    fields = load_form_fields()
    return jsonify(fields)

if __name__ == '__main__':
    app.run(debug=True, port=5000)