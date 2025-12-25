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

    # Tạo recipes mẫu nếu chưa có
    if not RecipeInfo.query.first():
        from app.models.model import RecipeInfo, RecipesContribution, RecipeNutrition, RecipeIngredients, RecipeSteps

        # Tạo 3 recipes mẫu cho các bữa ăn
        recipes_data = [
            {
                'name': 'Bánh mì trứng ốp la',
                'type': 'Breakfast',
                'status': 'Published',
                'summary': 'Bánh mì nướng giòn với trứng ốp la và rau',
                'ingredients': [
                    {'name_ingredient': 'Bánh mì', 'quantity': 1, 'unit': 'ổ'},
                    {'name_ingredient': 'Trứng gà', 'quantity': 2, 'unit': 'quả'},
                    {'name_ingredient': 'Rau xà lách', 'quantity': 50, 'unit': 'g'}
                ],
                'nutrition': {
                    'calories': 350, 'fat': 15, 'saturated_fat': 4, 'carbohydrates': 40,
                    'sugar': 5, 'cholesterol': 200, 'sodium': 600, 'protein': 18, 'alcohol': 0
                },
                'steps': [
                    {'step_number': 1, 'content': 'Nướng bánh mì cho giòn'},
                    {'step_number': 2, 'content': 'Ốp la trứng với bơ'},
                    {'step_number': 3, 'content': 'Xếp trứng và rau vào bánh mì'}
                ]
            },
            {
                'name': 'Cơm gà xào rau',
                'type': 'Lunch',
                'status': 'Published',
                'summary': 'Cơm trắng với gà xào và rau củ',
                'ingredients': [
                    {'name_ingredient': 'Cơm trắng', 'quantity': 200, 'unit': 'g'},
                    {'name_ingredient': 'Thịt gà', 'quantity': 150, 'unit': 'g'},
                    {'name_ingredient': 'Rau củ', 'quantity': 100, 'unit': 'g'}
                ],
                'nutrition': {
                    'calories': 550, 'fat': 20, 'saturated_fat': 6, 'carbohydrates': 65,
                    'sugar': 8, 'cholesterol': 120, 'sodium': 800, 'protein': 35, 'alcohol': 0
                },
                'steps': [
                    {'step_number': 1, 'content': 'Nấu cơm trắng'},
                    {'step_number': 2, 'content': 'Xào gà với rau củ'},
                    {'step_number': 3, 'content': 'Trộn cơm với gà xào'}
                ]
            },
            {
                'name': 'Cá hấp gừng',
                'type': 'Dinner',
                'status': 'Published',
                'summary': 'Cá tươi hấp với gừng và hành',
                'ingredients': [
                    {'name_ingredient': 'Cá tươi', 'quantity': 200, 'unit': 'g'},
                    {'name_ingredient': 'Gừng', 'quantity': 20, 'unit': 'g'},
                    {'name_ingredient': 'Hành lá', 'quantity': 30, 'unit': 'g'}
                ],
                'nutrition': {
                    'calories': 280, 'fat': 8, 'saturated_fat': 2, 'carbohydrates': 5,
                    'sugar': 2, 'cholesterol': 80, 'sodium': 400, 'protein': 45, 'alcohol': 0
                },
                'steps': [
                    {'step_number': 1, 'content': 'Làm sạch cá'},
                    {'step_number': 2, 'content': 'Ướp cá với gừng'},
                    {'step_number': 3, 'content': 'Hấp cá trong 15 phút'}
                ]
            }
        ]

        for recipe_data in recipes_data:
            # Tạo recipe
            recipe = RecipeInfo(
                name_recipe=recipe_data['name'],
                type=recipe_data['type'],
                status=recipe_data['status'],
                summary=recipe_data['summary']
            )
            db.session.add(recipe)
            db.session.flush()  # Để lấy id_recipe

            # Tạo contribution record (approved)
            contribution = RecipesContribution(
                id_recipe=recipe.id_recipe,
                id_user=1,
                accept_contribution=True
            )
            db.session.add(contribution)

            # Tạo nutrition
            nutrition = RecipeNutrition(
                id_recipe=recipe.id_recipe,
                **recipe_data['nutrition']
            )
            db.session.add(nutrition)
            db.session.flush()

            # Tạo ingredients
            for ingredient in recipe_data['ingredients']:
                ing = RecipeIngredients(
                    id_recipe=recipe.id_recipe,
                    **ingredient
                )
                db.session.add(ing)

            # Tạo steps
            for step in recipe_data['steps']:
                st = RecipeSteps(
                    id_recipe=recipe.id_recipe,
                    **step
                )
                db.session.add(st)

        db.session.commit()
        print("Created sample recipes for meal planning")

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5207)
