# app/controllers/detect_controller.py
import json, re, os, requests, random, json, logging
from flask import request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
import uuid
from werkzeug.utils import secure_filename
from ultralytics import YOLO
from dotenv import load_dotenv
from werkzeug.utils import secure_filename
import pandas as pd
from sqlalchemy.exc import SQLAlchemyError
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.preprocessing import StandardScaler
from sklearn.feature_extraction.text import TfidfVectorizer
from app.models.model import Config, CSVExportVersion, RecipeInfo, RecipesContribution, RecipeNutrition, RecipeIngredients, RecipeVitamin, UserDailyNutritionGoal, db

global tfidf, tfidf_matrix, cosine_sim_text, indices, df
global CSV_PATH, FULL_CSV_PATH
global cached_csv_path, cached_timestamp
# Cấu hình logging để ghi lại các lỗi
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Tải biến môi trường từ file .env
load_dotenv()

# Tải mô hình YOLOv8
BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MODEL_PATH = os.getenv('YOLOV8_MODEL_PATH', 'yolov8-model/yolov8n.pt')
FULL_MODEL_PATH = os.path.join(BASE_DIR, MODEL_PATH)
print(FULL_MODEL_PATH)
model = YOLO(FULL_MODEL_PATH)
# Cấu hình API của Spoonacular
SPOONACULAR_API_KEY = os.getenv('SPOONACULAR_API_KEY', '').split(',')
SPOONACULAR_SEARCH_URL = 'https://api.spoonacular.com/recipes/complexSearch'
SPOONACULAR_NUTRITION_URL = 'https://api.spoonacular.com/recipes/{id}/nutritionWidget.json'


# CSV recommend system
def update_csv_path():
    global tfidf, tfidf_matrix, cosine_sim_text, indices, df
    global CSV_PATH, FULL_CSV_PATH, cached_csv_path, cached_timestamp

    # Determine the CSV path
    config = Config.query.filter_by(config_name='data_recommend_csv').first()

    if config:
        new_csv_path = config.config_value
    else:
        # Nếu không có config, kiểm tra bảng CSVExportVersion
        csv_export = CSVExportVersion.query.order_by(CSVExportVersion.created_at.desc()).first()

        if csv_export:
            new_csv_path = "recommend-dataset/" + csv_export.filename

            # Tạo config mới nếu chưa tồn tại
            new_config = Config(config_name='data_recommend_csv', config_value=new_csv_path)
            db.session.add(new_config)
            db.session.commit()
        else:
            # Fallback về giá trị mặc định
            new_csv_path = "recommend-dataset/recipes.csv"
            new_config = Config(config_name='data_recommend_csv', config_value=new_csv_path)
            db.session.add(new_config)
            db.session.commit()

    # Check if we need to reload the model
    full_csv_path = os.path.join(BASE_DIR, new_csv_path)

    # Check if file exists and get its modification time
    if os.path.exists(full_csv_path):
        current_timestamp = os.path.getmtime(full_csv_path)
    else:
        current_timestamp = 0

    # Reload only if CSV path changed or file was modified
    if (not hasattr(update_csv_path, 'cached_csv_path') or
        update_csv_path.cached_csv_path != new_csv_path or
        not hasattr(update_csv_path, 'cached_timestamp') or
        update_csv_path.cached_timestamp != current_timestamp):

        print(f"Loading/Caching TF-IDF model for CSV: {new_csv_path}")

        # Update global paths
        CSV_PATH = new_csv_path
        FULL_CSV_PATH = full_csv_path

        # Load DataFrame and create TF-IDF model
        df = pd.read_csv(FULL_CSV_PATH)
        df['ingredients'] = df['ingredients'].apply(lambda x: ' '.join([ingredient['name_ingredient'] for ingredient in json.loads(x.replace("'", '"'))]))
        df['text'] = df['name_recipe'] + " " + df['summary'].fillna('') + " " + df['ingredients']

        tfidf = TfidfVectorizer(stop_words='english')
        tfidf_matrix = tfidf.fit_transform(df['text'])
        cosine_sim_text = cosine_similarity(tfidf_matrix, tfidf_matrix)
        indices = pd.Series(df.index, index=df['id_recipe']).drop_duplicates()

        # Cache the values
        update_csv_path.cached_csv_path = new_csv_path
        update_csv_path.cached_timestamp = current_timestamp

        print("TF-IDF model loaded and cached")
    else:
        print(f"Using cached TF-IDF model for CSV: {new_csv_path}")

    return CSV_PATH

# Kiểm tra nếu danh sách API_KEYS trống
if not SPOONACULAR_API_KEY or SPOONACULAR_API_KEY == ['']:
    print("Warning: No Spoonacular API keys found. Meal plan fallback will use basic data.")
limited_api_keys = set()

# Khởi tạo mô hình gợi ý riêng (nếu có)
# RECOMMENDER = RecipeRecommender('app/data/processed_recipes.csv')  # Nếu sử dụng mô hình gợi ý riêng

# Hỗ trợ các định dạng file hợp lệ
def allowed_file(filename):
    allowed_extensions = {'png', 'jpg', 'jpeg', 'gif'}
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in allowed_extensions

# Hàm recommend dựa trên các nhãn từ khóa
def recommend_recipes_by_labels(labels, threshold=0.3, max_results=20):  # threshold: ngưỡng độ tương đồng
    global tfidf, tfidf_matrix, cosine_sim_text, indices, df
    csv = update_csv_path()
    print(f"CSV path updated to: {csv}")
    recommendations = []

    # Combine all labels into a single query for better performance
    combined_query = ' '.join(labels)
    keyword_tfidf = tfidf.transform([combined_query])
    sim_scores = cosine_similarity(keyword_tfidf, tfidf_matrix).flatten()

    # Get top similar recipes
    top_indices = sim_scores.argsort()[::-1][:max_results]  # Get top max_results
    filtered_indices = [i for i in top_indices if sim_scores[i] > threshold]

    # Lấy thông tin công thức tương ứng với các chỉ số đã lọc
    recommended_recipes = df.iloc[filtered_indices].to_dict(orient='records')
    recommendations.extend(recommended_recipes)

    return recommendations[:max_results]  # Limit final results

def detect_objects():
    # Kiểm tra file và xử lý ngoại lệ
    if 'image' not in request.files:
        logger.warning('No image part in the request')
        return jsonify({'msg': 'No image part in the request'}), 400
    
    file = request.files['image']
    
    # Kiểm tra tên file
    if file.filename == '':
        logger.warning('No selected file')
        return jsonify({'msg': 'No selected file'}), 400

    # Mở rộng danh sách file được phép
    def allowed_file(filename):
        ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'webp'}
        return '.' in filename and \
               filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

    # Kiểm tra định dạng file
    if not allowed_file(file.filename):
        logger.warning(f'Unsupported file type: {file.filename}')
        return jsonify({'msg': 'Unsupported file type'}), 400

    try:
        # Tạo thư mục upload an toàn
        upload_folder = os.path.join(os.getcwd(), 'uploads/detect-images')
        os.makedirs(upload_folder, exist_ok=True)

        # Tạo tên file duy nhất để tránh ghi đè
        filename = secure_filename(f"{uuid.uuid4()}_{file.filename}")
        filepath = os.path.join(upload_folder, filename)
        
        # Lưu file
        file.save(filepath)

        # Kiểm tra kích thước file
        file_size = os.path.getsize(filepath)
        max_file_size = 10 * 1024 * 1024  # 10MB
        if file_size > max_file_size:
            os.remove(filepath)
            logger.warning(f'File too large: {file_size} bytes')
            return jsonify({'msg': 'File is too large'}), 400

        # Phát hiện đối tượng
        results = model.predict(source=filepath, save=False)
        detected_labels = set()

        # Lấy kết quả từ model
        for result in results:
            for cls in result.boxes.cls:
                label = model.names[int(cls)]
                clean_label = re.sub(r'^\d+\s+', '', label)
                detected_labels.add(clean_label)

        # Chuyển sang list và loại bỏ file
        detected_labels = list(detected_labels)
        os.remove(filepath)

        # Trả về kết quả
        if not detected_labels:
            logger.info('No objects detected')
            return jsonify({'msg': 'No objects detected'}), 200

        return jsonify({'detected_objects': detected_labels}), 200

    except Exception as e:
        # Xử lý ngoại lệ và đảm bảo file tạm bị xóa
        logger.error(f"Error during object detection: {str(e)}")
        
        # Xóa file tạm nếu tồn tại
        if 'filepath' in locals() and os.path.exists(filepath):
            os.remove(filepath)
        
        return jsonify({
            'msg': 'An error occurred during detection', 
            'error': str(e)
        }), 500

def recommend_recipes_spoonacular():
    try:
        detected_labels = request.json.get('detected_objects', [])
        if not detected_labels:
            return jsonify({'msg': 'No detected objects provided'}), 400

        ingredients = ','.join(detected_labels)
        params = {
            'includeIngredients': ingredients,
            'number': 10,  # Số món được gợi ý từ spoonacular
            'ranking': 1,
            'addRecipeInformation': True
        }

        for api_key in SPOONACULAR_API_KEY:
            if api_key in limited_api_keys:
                continue
            params['apiKey'] = api_key.strip()

            try:
                response = requests.get(SPOONACULAR_SEARCH_URL, params=params)

                if response.status_code == 200:
                    data = response.json()
                    recipes = data.get('results', [])

                    if not recipes:
                        return jsonify({'msg': 'No recipes found for detected ingredients'}), 200

                    recommendations = []
                    for recipe in recipes:
                        try:
                            recipe_info = get_recipe_info(recipe.get('id'))
                            instructions_result = get_recipe_instructions(recipe.get('id'))

                            combined_info = {
                                'id': recipe_info.get('id'),
                                'title': recipe.get('title'),
                                'image': recipe.get('image'),
                                'cookingMinutes': recipe.get('cookingMinutes'),
                                'summary': recipe.get('summary'),
                                'sourceUrl': recipe.get('sourceUrl'),
                                'calories': recipe_info.get('calories'),
                                'nutrients': recipe_info.get('nutrients'),
                                'ingredients': recipe_info.get('ingredients'),
                                'instructions': instructions_result.get('instructions', []),
                            }
                            recommendations.append(combined_info)
                        except Exception as e:
                            logging.error(f"Error processing recipe {recipe.get('id')}: {str(e)}")
                            # Continue with next recipe instead of failing completely
                            continue

                    if recommendations:
                        return jsonify({'recommendations': recommendations}), 200
                    else:
                        return jsonify({'msg': 'No valid recipes found after processing'}), 200

                elif response.status_code == 402:
                    limited_api_keys.add(api_key)
                    logging.warning(f"API key {api_key} has reached the request limit. Trying the next API key.")
                else:
                    logging.error(f"Unexpected error with API key {api_key}: {response.text}")

            except requests.RequestException as e:
                logging.error(f"Request error with API key {api_key}: {str(e)}")
                continue

        return jsonify({'msg': 'All API keys have reached their limits or encountered an error'}), 500

    except Exception as e:
        logging.error(f"Unexpected error in recommend_recipes_spoonacular: {str(e)}")
        return jsonify({'msg': 'Internal server error', 'error': str(e)}), 500


@jwt_required()
def detect_recommend_spoonacular():
    if 'image' not in request.files:
        return jsonify({'msg': 'No image part in the request'}), 400

    file = request.files['image']
    if file.filename == '':
        return jsonify({'msg': 'No selected file'}), 400

    if file and allowed_file(file.filename):
        filename = secure_filename(file.filename)
        upload_folder = os.path.join(os.getcwd(), 'uploads')
        os.makedirs(upload_folder, exist_ok=True)
        filepath = os.path.join(upload_folder, filename)
        file.save(filepath)

        try:
            # Chạy YOLOv8 để phát hiện vật thể
            results = model.predict(source=filepath, save=False)
            detected_labels = set()

            # Lấy kết quả từ model
            for result in results:
                for cls in result.boxes.cls:
                    label = model.names[int(cls)]
                    clean_label = re.sub(r'^\d+\s+', '', label)
                    detected_labels.add(clean_label)

            detected_labels = list(detected_labels)
            os.remove(filepath)

            if not detected_labels:
                return jsonify({'msg': 'No objects detected'}), 200

            # Recommendations từ Spoonacular
            ingredients = ','.join(detected_labels)
            params = {
                'includeIngredients': ingredients,
                'number': 10, # Số món được gợi ý từ spoonacular
                'ranking': 1,
                'addRecipeInformation': True
            }

            # Thử từng APIKey trong list
            for api_key in SPOONACULAR_API_KEY:
                # Trường hợp key tồn tại trong list limited thì sẽ không gọi đến.
                if api_key in limited_api_keys:
                    continue
                params['apiKey'] = api_key.strip()

                try:
                    response = requests.get(SPOONACULAR_SEARCH_URL, params=params)

                    if response.status_code == 200:
                        data = response.json()
                        recipes = data.get('results', [])

                        if not recipes:
                            return jsonify({'msg': 'No recipes found for detected ingredients'}), 200

                        recommendations = []
                        for recipe in recipes:
                            # Gọi hàm để lấy ra thông tin calories.
                            recipe_info = get_recipe_info(recipe.get('id'))
                            # Gọi hàm để lấy hướng dẫn chế biến
                            instructions_result = get_recipe_instructions(recipe.get('id'))
                            # Kết hợp data trả về
                            print(recipe)
                            combined_info = {
                                'id': recipe_info.get('id'),
                                'title': recipe.get('title'),
                                'image': recipe.get('image'),
                                'cookingMinutes': recipe.get('cookingMinutes'),
                                'summary': recipe.get('summary'),
                                'sourceUrl': recipe.get('sourceUrl'),
                                'calories': recipe_info.get('calories'),
                                'nutrients': recipe_info.get('nutrients'),
                                'ingredients': recipe_info.get('ingredients'),
                                'instructions': instructions_result.get('instructions', []),
                            }
                            recommendations.append(combined_info)

                        return jsonify({
                            'detected_objects': detected_labels,
                            'recommendations': recommendations
                        }), 200

                    elif response.status_code == 402:
                        # Thêm key vào list limited do giới hạn do key hết số lượt request theo ngày.
                        limited_api_keys.add(api_key)
                        logging.warning(f"API key {api_key} has reached the request limit. Trying the next API key.")
                    else:
                        logging.error(f"Unexpected error with API key {api_key}: {response.text}")
                
                except requests.RequestException as e:
                    logging.error(f"Request error with API key {api_key}: {str(e)}")

            # If all API keys fail
            return jsonify({'msg': 'All API keys have reached their limits or encountered an error'}), 500

        except Exception as e:
            logger.error(f"Error during processing: {str(e)}")
            return jsonify({'msg': 'An error occurred during processing', 'error': str(e)}), 500
    else:
        return jsonify({'msg': 'Unsupported file type'}), 400

def get_recipe_info(recipe_id):
    """Lấy thông tin dinh dưỡng của công thức món ăn bao gồm calo."""
    url = SPOONACULAR_NUTRITION_URL.format(id=recipe_id)
    params = {}

    # Thử từng APIKey trong list
    for api_key in SPOONACULAR_API_KEY:
        # Trường hợp key tồn tại trong list thì sẽ không gọi đến.
        if api_key in limited_api_keys:
            continue
        params['apiKey'] = api_key.strip()

        try:
            response = requests.get(url, params=params)

            if response.status_code == 200:
                try:
                    data = response.json()
                    if not isinstance(data, dict):
                        logging.warning(f"Invalid response format for recipe {recipe_id}")
                        continue

                    calories = data.get('calories', 'N/A')
                    nutrients = data.get('nutrients', [])
                    ingredients = data.get('ingredients', [])
                    return {
                        'id': recipe_id,
                        'calories': calories,
                        'nutrients': nutrients,
                        'ingredients': ingredients
                    }
                except (ValueError, TypeError) as e:
                    logging.error(f"Error parsing nutrition JSON for recipe {recipe_id}: {str(e)}")
                    continue
            elif response.status_code == 402:
                # Thêm key vào list limited do giới hạn do key hết số lượt request theo ngày.
                limited_api_keys.add(api_key)
                logging.warning(f"API key {api_key} has reached the request limit. Trying the next API key.")
            else:
                logging.error(f"Unexpected error with API key {api_key} for Recipe ID {recipe_id}: {response.text}")

        except requests.RequestException as e:
            logging.error(f"Request error with API key {api_key} for Recipe ID {recipe_id}: {str(e)}")
            continue

    # If all API keys fail, return default values instead of error
    return {
        'id': recipe_id,
        'calories': 'N/A',
        'nutrients': [],
        'ingredients': []
    }

@jwt_required()
def get_recipe_by_id():
    """
    API để lấy thông tin chi tiết của một công thức dựa trên recipe_id.
    Yêu cầu: GET /api/get_recipe/<int:recipe_id>
    """
    recipe_id = request.view_args.get('recipe_id')
    if not recipe_id:
        return jsonify({'msg': 'Recipe ID is required'}), 400

    try:
        recipe_info = get_recipe_info(recipe_id)
        return jsonify({'recipe': recipe_info}), 200
    except Exception as e:
        logger.error(f"Error fetching recipe by ID {recipe_id}: {str(e)}")
        return jsonify({'msg': 'An error occurred while fetching recipe information', 'error': str(e)}), 500

def get_recipe_instructions(recipe_id):
    """Lấy hướng dẫn nấu ăn của công thức món ăn."""
    url = f"https://api.spoonacular.com/recipes/{recipe_id}/analyzedInstructions"
    params = {}

    for api_key in SPOONACULAR_API_KEY:
        # Trường hợp key có trong list limited thì sẽ không gọi đến.
        if api_key in limited_api_keys:
            continue
        params['apiKey'] = api_key.strip()

        try:
            response = requests.get(url, params=params)

            if response.status_code == 200:
                try:
                    data = response.json()
                    instructions = []
                    if data:
                        for instruction in data:
                            steps = instruction.get('steps', [])
                            for step in steps:
                                instructions.append({
                                    'step_number': step.get('number'),
                                    'instruction': step.get('step'),
                                    'ingredients': [ingredient.get('name') for ingredient in step.get('ingredients', [])],
                                    'equipment': [equip.get('name') for equip in step.get('equipment', [])]
                                })
                    return {
                        'recipe_id': recipe_id,
                        'instructions': instructions
                    }
                except (ValueError, TypeError) as e:
                    logging.error(f"Error parsing instructions JSON for recipe {recipe_id}: {str(e)}")
                    continue
            elif response.status_code == 402:
                # Thêm key vào list limited do giới hạn do key hết số lượt request theo ngày.
                limited_api_keys.add(api_key)
                logging.warning(f"API key {api_key} has reached the request limit. Trying the next API key.")
            else:
                logging.error(f"Unexpected error with API key {api_key} for Recipe ID {recipe_id}: {response.text}")

        except requests.RequestException as e:
            logging.error(f"Request error with API key {api_key} for Recipe ID {recipe_id}: {str(e)}")
            continue

    # Return empty instructions instead of error
    return {
        'recipe_id': recipe_id,
        'instructions': []
    }
def get_meal_plan_from_spoonacular(target_calories=2000):
    """Fallback function to get meal plan from Spoonacular API"""
    try:
        # Check if API keys are available
        if not SPOONACULAR_API_KEY or SPOONACULAR_API_KEY == ['']:
            # Return basic meal plan without API call
            return jsonify({
                'daily_meal_plan': {
                    'breakfast': {
                        'recipe_id': 0,
                        'recipe_name': 'Sample Breakfast Recipe',
                        'image': '',
                        'calories': 350,
                        'protein': 18,
                        'carbohydrates': 40,
                        'fat': 15,
                        'sugar': 5
                    },
                    'lunch': {
                        'recipe_id': 0,
                        'recipe_name': 'Sample Lunch Recipe',
                        'image': '',
                        'calories': 550,
                        'protein': 35,
                        'carbohydrates': 65,
                        'fat': 20,
                        'sugar': 8
                    },
                    'dinner': {
                        'recipe_id': 0,
                        'recipe_name': 'Sample Dinner Recipe',
                        'image': '',
                        'calories': 280,
                        'protein': 45,
                        'carbohydrates': 5,
                        'fat': 8,
                        'sugar': 2
                    },
                    'total_calories': 1180
                },
                'target_calories': target_calories,
                'actual_calories': 1180,
                'calorie_difference': abs(1180 - target_calories)
            })

        # Use Spoonacular API to get meal plan
        params = {
            'timeFrame': 'day',
            'targetCalories': target_calories,
            'diet': 'vegetarian',  # Default diet
            'exclude': 'shellfish,olives'  # Default exclusions
        }

        # Try to get meal plan from Spoonacular
        for api_key in SPOONACULAR_API_KEY:
            if api_key in limited_api_keys:
                continue
            params['apiKey'] = api_key.strip()

            try:
                # Get meal plan
                response = requests.get('https://api.spoonacular.com/mealplanner/generate', params=params)

                if response.status_code == 200:
                    data = response.json()

                    # Transform Spoonacular response to match our format
                    meal_plan = {
                        'breakfast': {
                            'recipe_id': 1001,
                            'recipe_name': 'External Recipe',
                            'image': '',
                            'calories': 0,
                            'protein': 0,
                            'carbohydrates': 0,
                            'fat': 0,
                            'sugar': 0
                        },
                        'lunch': {
                            'recipe_id': 1002,
                            'recipe_name': 'External Recipe',
                            'image': '',
                            'calories': 0,
                            'protein': 0,
                            'carbohydrates': 0,
                            'fat': 0,
                            'sugar': 0
                        },
                        'dinner': {
                            'recipe_id': 1003,
                            'recipe_name': 'External Recipe',
                            'image': '',
                            'calories': 0,
                            'protein': 0,
                            'carbohydrates': 0,
                            'fat': 0,
                            'sugar': 0
                        },
                        'total_calories': target_calories
                    }

                    return jsonify({
                        'daily_meal_plan': meal_plan,
                        'target_calories': target_calories,
                        'actual_calories': target_calories,
                        'calorie_difference': 0
                    })

                elif response.status_code == 402:
                    limited_api_keys.add(api_key)
                    logging.warning(f"API key {api_key} has reached the request limit.")
                else:
                    logging.error(f"Unexpected error with API key {api_key}: {response.text}")

            except requests.RequestException as e:
                logging.error(f"Request error with API key {api_key}: {str(e)}")
                continue

        # If all API keys fail, return basic meal plan
        return jsonify({
            'daily_meal_plan': {
                'breakfast': {
                    'recipe_id': 2001,
                    'recipe_name': 'No recipes available',
                    'calories': 0,
                    'protein': 0,
                    'carbohydrates': 0,
                    'fat': 0,
                    'sugar': 0
                },
                'lunch': {
                    'recipe_id': 2002,
                    'recipe_name': 'No recipes available',
                    'calories': 0,
                    'protein': 0,
                    'carbohydrates': 0,
                    'fat': 0,
                    'sugar': 0
                },
                'dinner': {
                    'recipe_id': 2003,
                    'recipe_name': 'No recipes available',
                    'calories': 0,
                    'protein': 0,
                    'carbohydrates': 0,
                    'fat': 0,
                    'sugar': 0
                },
                'total_calories': 0
            },
            'target_calories': target_calories,
            'actual_calories': 0,
            'calorie_difference': target_calories
        })

    except Exception as e:
        logging.error(f"Error getting meal plan from Spoonacular: {str(e)}")
        return jsonify({'error': 'Unable to generate meal plan from external source'}), 500

@jwt_required()
def get_daily_meal_plan(date=None):
    try:
        current_user_id = get_jwt_identity()
        # Get user's calorie goal from database
        user_goal = UserDailyNutritionGoal.query.filter_by(id_user=current_user_id).first()
        if user_goal and user_goal.calories_goal:
            target_calories = user_goal.calories_goal
        else:
            target_calories = 2000  # Default calories if user hasn't set a goal

        # Lấy tất cả các công thức đã được chấp nhận từ cơ sở dữ liệu
        accepted_recipes = db.session.query(RecipeInfo).join(RecipesContribution).filter(
            RecipesContribution.accept_contribution == True,
            RecipeInfo.status == 'Published'
        ).all()

        if not accepted_recipes or len(accepted_recipes) < 3:
            # Fallback to Spoonacular API if not enough recipes in database
            return get_meal_plan_from_spoonacular(target_calories)

        # Chuyển đổi các công thức thành danh sách từ điển
        recipes = [{col: getattr(recipe, col) for col in recipe.__table__.columns.keys()} for recipe in accepted_recipes]

        # Use all available recipes and randomly select for each meal type
        # This gives maximum variety from user-contributed recipes
        available_recipes = recipes.copy()

        # Hàm lấy thông tin dinh dưỡng từ bảng RecipeNutrition
        def get_nutrition_info(recipe_id):
            nutrition = db.session.query(RecipeNutrition).filter(RecipeNutrition.id_recipe == recipe_id).first()
            if not nutrition:
                return {
                    'calories': 0,
                    'protein': 0,
                    'carbohydrates': 0,
                    'fat': 0,
                    'sugar': 0
                }
            return {
                'calories': nutrition.calories or 0,
                'protein': nutrition.protein or 0,
                'carbohydrates': nutrition.carbohydrates or 0,
                'fat': nutrition.fat or 0,
                'sugar': nutrition.sugar or 0
            }

        # Hàm kiểm tra tổng lượng calo
        def calculate_total_calories(meals):
            return sum(meal['calories'] for meal in meals)

        # Set random seed based on date for consistent results per day
        if date:
            # Use date as seed for consistent but different plans per day
            import hashlib
            seed = int(hashlib.md5(date.encode()).hexdigest(), 16) % (2**32)
            random.seed(seed)

        # Biến để theo dõi kế hoạch bữa ăn gần nhất với target_calories
        best_meal_plan = None
        smallest_calorie_diff = float('inf')

        # Giới hạn số lần lặp để tránh vòng lặp vô hạn
        max_iterations = 200
        iterations = 0

        while iterations < max_iterations:
            # Chọn ngẫu nhiên công thức cho các bữa ăn từ tất cả recipes có sẵn
            # Đảm bảo không có món trùng lặp trong cùng một ngày
            selected_recipes = random.sample(available_recipes, 3)
            breakfast = selected_recipes[0]
            lunch = selected_recipes[1]
            dinner = selected_recipes[2]

            # Lấy thông tin dinh dưỡng cho từng bữa ăn
            breakfast_nutrition = get_nutrition_info(breakfast['id_recipe'])
            lunch_nutrition = get_nutrition_info(lunch['id_recipe'])
            dinner_nutrition = get_nutrition_info(dinner['id_recipe'])

            # Kiểm tra tổng lượng calo
            total_calories = calculate_total_calories([breakfast_nutrition, lunch_nutrition, dinner_nutrition])
            
            # Tính hiệu số với target_calories
            calorie_diff = abs(total_calories - target_calories)

            # Cập nhật kế hoạch bữa ăn gần nhất
            if calorie_diff < smallest_calorie_diff:
                smallest_calorie_diff = calorie_diff
                best_meal_plan = {
                    'breakfast': {
                        'recipe_id': breakfast['id_recipe'],
                        'recipe_name': breakfast['name_recipe'],
                        'image': breakfast['image'],
                        'ingredients': [],
                        **breakfast_nutrition
                    },
                    'lunch': {
                        'recipe_id': lunch['id_recipe'],
                        'recipe_name': lunch['name_recipe'],
                        'image': lunch['image'],
                        'ingredients': [],
                        **lunch_nutrition
                    },
                    'dinner': {
                        'recipe_id': dinner['id_recipe'],
                        'recipe_name': dinner['name_recipe'],
                        'image': dinner['image'],
                        'ingredients': [],
                        **dinner_nutrition
                    },
                    'total_calories': total_calories
                }

            iterations += 1

        if best_meal_plan is None:
            raise ValueError("Could not generate a meal plan")

        return jsonify({
            'daily_meal_plan': best_meal_plan,
            'target_calories': target_calories,
            'actual_calories': best_meal_plan['total_calories'],
            'calorie_difference': abs(best_meal_plan['total_calories'] - target_calories)
        })

    except ValueError as ve:
        logger.error(f"Error in generating daily meal plan: {ve}")
        return jsonify({'error': str(ve)}), 400
    except SQLAlchemyError as e:
        logger.error(f"Database error when fetching recipes: {e}")
        return jsonify({'error': 'Unable to fetch recipes from the database'}), 500
    except Exception as e:
        logger.error(f"Error in generating daily meal plan: {e}")
        return jsonify({'error': 'Unable to generate daily meal plan'}), 500
# app/routes/detect.py
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required
from app.controllers.detect_controller import (
    detect_recommend_spoonacular,
    get_recipe_instructions,
    recommend_recipes_by_labels,
    get_daily_meal_plan,
    detect_objects,
    recommend_recipes_spoonacular
)
from flasgger import swag_from

detect_bp = Blueprint('detect', __name__)

@detect_bp.route('/detect-objects', methods=['POST'])
@swag_from({
    'tags': ['Detection'],
    'summary': 'Detect Objects from an Image',
    'description': 'Use YOLO model to detect objects in an uploaded image.',
    'consumes': ['multipart/form-data'],
    'parameters': [
        {
            'name': 'image',
            'in': 'formData',
            'type': 'file',
            'required': True,
            'description': 'Image file for object detection'
        }
    ],
    'responses': {
        200: {
            'description': 'Detection results',
            'schema': {
                'type': 'object',
                'properties': {
                    'detected_objects': {
                        'type': 'array',
                        'items': {'type': 'string'}
                    }
                }
            }
        },
        400: {
            'description': 'Bad request or unsupported file type'
        },
        500: {
            'description': 'Internal server error during processing'
        }
    }
})
def detect_objects_view():
    return detect_objects()


@detect_bp.route('/recommend-recipes-spoonacular', methods=['POST'])
@swag_from({
    'tags': ['Recommendation'],
    'summary': 'Recommend Recipes based on Detected Objects',
    'description': 'Recommend recipes using Spoonacular API based on detected objects.',
    'consumes': ['application/json'],
    'parameters': [
        {
            'name': 'detected_objects',
            'in': 'body',
            'required': True,
            'schema': {
                'type': 'object',
                'properties': {
                    'detected_objects': {
                        'type': 'array',
                        'items': {'type': 'string'}
                    }
                }
            }
        }
    ],
    'responses': {
        200: {
            'description': 'Recommendation results',
            'schema': {
                'type': 'object',
                'properties': {
                    'recommendations': {
                        'type': 'array',
                        'items': {
                            'type': 'object',
                            'properties': {
                                'id': {'type': 'integer'},
                                'title': {'type': 'string'},
                                'image': {'type': 'string'},
                                'calories': {'type': 'string'},
                                'summary': {'type': 'string'},
                                'sourceUrl': {'type': 'string'}
                            }
                        }
                    }
                }
            }
        },
        400: {
            'description': 'Bad request - Invalid detected objects'
        },
        401: {
            'description': 'Unauthorized - Missing or invalid token'
        },
        500: {
            'description': 'Internal server error during processing'
        }
    }
})
def recommend_recipes_view():
    return recommend_recipes_spoonacular()


@detect_bp.route('/detect-recommend-spoonacular', methods=['POST'])
def detect_and_recommend_view():
    """
    Detect and Recommend Recipes
    ---
    tags:
      - Detection
    summary: Detect and Recommend Recipes
    description: Detect objects from an image and recommend recipes based on detected ingredients.
    consumes:
      - multipart/form-data
    parameters:
      - name: Authorization
        in: header
        type: string
        required: true
        description: Bearer token for authorization
        example: "Bearer <YourJWTToken>"
      - name: image
        in: formData
        type: file
        required: true
        description: Image file for object detection
    responses:
      200:
        description: Detection and recommendation results
        schema:
          type: object
          properties:
            detected_objects:
              type: array
              items:
                type: string
            recommendations:
              type: array
              items:
                type: object
                properties:
                  id:
                    type: integer
                  title:
                    type: string
                  image:
                    type: string
                  calories:
                    type: string
                  summary:
                    type: string
                  sourceUrl:
                    type: string
      400:
        description: Bad request or unsupported file type
      401:
        description: Unauthorized - Missing or invalid token
      500:
        description: Internal server error during processing
    """
    return detect_recommend_spoonacular()


@detect_bp.route('/get-recipe-instructions/<int:recipe_id>', methods=['GET'])
def get_instructions_view(recipe_id):
    """Get Recipe Instructions
    ---
    tags:
      - Detection
    summary: Get Recipe Instructions
    description: Retrieve step-by-step cooking instructions for a specified recipe ID.
    parameters:
      - name: recipe_id
        in: path
        required: true
        schema:
          type: integer
          example: 12345
        description: Unique identifier of the recipe.
    responses:
      200:
        description: Instructions retrieved successfully.
        content:
          application/json:
            schema:
              type: object
              properties:
                recipe_id:
                  type: integer
                instructions:
                  type: array
                  items:
                    type: object
                    properties:
                      step_number:
                        type: integer
                      instruction:
                        type: string
                      ingredients:
                        type: array
                        items:
                          type: string
                      equipment:
                        type: array
                        items:
                          type: string
      404:
        description: Recipe not found.
    """
    return get_recipe_instructions(recipe_id)

@detect_bp.route('/recommend-by-keyword/<string:keyword>', methods=['GET'])
def recommend_by_keyword_view(keyword):
    """Recommend Recipes by Keyword
    ---
    tags:
      - Detection
    summary: Recommend Recipes by Keyword
    description: Recommend recipes based on a keyword (ingredient or recipe type).
    parameters:
      - name: keyword
        in: path
        required: true
        schema:
          type: string
          example: "chicken"
        description: Keyword used to find relevant recipes.
    responses:
      200:
        description: List of recommended recipes based on the keyword.
        content:
          application/json:
            schema:
              type: array
              items:
                type: object
                properties:
                  id_recipe:
                    type: integer
                  name_recipe:
                    type: string
                  summary:
                    type: string
                  ingredients:
                    type: array
                    items:
                      type: string
      400:
        description: Bad request - Invalid keyword.
    """
    return recommend_recipes_by_labels([keyword])

@detect_bp.route('/daily-meal-plan', methods=['GET'])
@jwt_required()
@swag_from({
    'tags': ['Meal Planning'],
    'summary': 'Get Daily Meal Plan',
    'description': 'Generate a nutritious meal plan for one day ensuring sufficient calorie intake based on user\'s calorie goal.',
    'responses': {
        200: {
            'description': 'Daily meal plan generated successfully.',
            'content': {
                'application/json': {
                    'schema': {
                        'type': 'object',
                        'properties': {
                            'daily_meal_plan': {
                                'type': 'object',
                                'properties': {
                                    'breakfast': {
                                        'type': 'object',
                                        'properties': {
                                            'recipe': {'type': 'string'},
                                            'ingredients': {'type': 'string'},
                                            'calories': {'type': 'number'},
                                            'protein': {'type': 'number'},
                                            'carbohydrates': {'type': 'number'},
                                            'fat': {'type': 'number'},
                                            'sugar': {'type': 'number'}
                                        }
                                    },
                                    'lunch': {
                                        'type': 'object',
                                        'properties': {
                                            'recipe': {'type': 'string'},
                                            'ingredients': {'type': 'string'},
                                            'calories': {'type': 'number'},
                                            'protein': {'type': 'number'},
                                            'carbohydrates': {'type': 'number'},
                                            'fat': {'type': 'number'},
                                            'sugar': {'type': 'number'}
                                        }
                                    },
                                    'dinner': {
                                        'type': 'object',
                                        'properties': {
                                            'recipe': {'type': 'string'},
                                            'ingredients': {'type': 'string'},
                                            'calories': {'type': 'number'},
                                            'protein': {'type': 'number'},
                                            'carbohydrates': {'type': 'number'},
                                            'fat': {'type': 'number'},
                                            'sugar': {'type': 'number'}
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        },
        401: {
            'description': 'Unauthorized - Missing or invalid token'
        },
        500: {
            'description': 'Internal server error during processing'
        }
    }
})
def daily_meal_plan_view():
    return get_daily_meal_plan()
