# run.py

from app import create_app, db
from app.models.model import User, RecipeInfo, RecipesContribution, RecipeNutrition, RecipeIngredients, RecipeSteps, RecipeVitamin
from flask_cors import CORS

app = create_app()
CORS(app)

@app.route("/")
def home():
    return "Hello, Flask đã chạy thành công 🚀"


with app.app_context():
    db.create_all()
    # Tạo người dùng mẫu nếu chưa có
    user = User.query.filter_by(username='admin').first()
    if not user:
        user = User(username='admin', email='admin@gmail.com')
        user.set_password('admin')
        db.session.add(user)
        db.session.commit()
    else:
        # Update password to use pbkdf2 method
        user.set_password('admin')
        db.session.commit()

    # Note: Meal planning now uses user-contributed recipes from the database
    # No hardcoded recipes - the system will use recipes contributed by users

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5207)
