from flask import Blueprint, jsonify, request
from app.controllers.chat_controller import chat_with_ai
from flasgger import swag_from

chat_bp = Blueprint('chat', __name__)

@chat_bp.route('/chat', methods=['POST'])
@swag_from({
    'tags': ['Chat'],
    'summary': 'Chat with AI Assistant',
    'description': 'Send a message to the AI food assistant and get a response.',
    'parameters': [
        {
            'name': 'body',
            'in': 'body',
            'required': True,
            'schema': {
                'type': 'object',
                'properties': {
                    'message': {'type': 'string', 'example': 'What can I cook with chicken and rice?'}
                },
                'required': ['message']
            }
        }
    ],
    'responses': {
        200: {
            'description': 'Chat response',
            'schema': {
                'type': 'object',
                'properties': {
                    'response': {'type': 'string'}
                }
            }
        },
        400: {
            'description': 'Bad request - Missing message'
        },
        500: {
            'description': 'Internal server error'
        }
    }
})
def chat_view():
    data = request.get_json()
    message = data.get('message')
    if not message:
        return jsonify({'error': 'Message is required'}), 400

    response = chat_with_ai(message)
    return jsonify({'response': response}), 200
