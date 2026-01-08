import React, { useState, useEffect } from 'react';
import { View, Text, Image, ScrollView, StyleSheet, TouchableOpacity, SafeAreaView, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function RecipeDetail({ route }) {
  const navigation = useNavigation();
  const { recipe, recipeId } = route.params;
  const [activeTab, setActiveTab] = useState('ingredients');
  const [customRecipe, setCustomRecipe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isFavourite, setIsFavourite] = useState(false);

  const isSpoonacularRecipe = recipe && recipe.title && !recipe.name_recipe;

  // Function to format vitamin names for display
  const formatVitaminName = (key) => {
    const vitaminMap = {
      'calcium': 'Calcium',
      'iron': 'Iron',
      'vitamin_a': 'Vitamin A',
      'vitamin_c': 'Vitamin C',
      'vitamin_d': 'Vitamin D',
      'vitamin_e': 'Vitamin E',
      'vitamin_k': 'Vitamin K',
      'vitamin_b1': 'Vitamin B1',
      'vitamin_b2': 'Vitamin B2',
      'vitamin_b3': 'Vitamin B3',
      'vitamin_b5': 'Vitamin B5',
      'vitamin_b6': 'Vitamin B6',
      'vitamin_b12': 'Vitamin B12',
      'fiber': 'Fiber'
    };

    return vitaminMap[key] || key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' ');
  };

  // Function to get vitamin units
  const getVitaminUnit = (key) => {
    const unitMap = {
      'calcium': 'mg',
      'iron': 'mg',
      'vitamin_a': 'IU',
      'vitamin_c': 'mg',
      'vitamin_d': 'µg',
      'vitamin_e': 'mg',
      'vitamin_k': 'µg',
      'vitamin_b1': 'mg',
      'vitamin_b2': 'mg',
      'vitamin_b3': 'mg',
      'vitamin_b5': 'mg',
      'vitamin_b6': 'mg',
      'vitamin_b12': 'µg',
      'fiber': 'g'
    };
    return unitMap[key] || '';
  };

  // Function to format nutrient names properly
  const formatNutrientName = (key) => {
    const nutrientMap = {
      'saturated_fat': 'Saturated Fat',
      'trans_fat': 'Trans Fat',
      'polyunsaturated_fat': 'Polyunsaturated Fat',
      'monounsaturated_fat': 'Monounsaturated Fat'
    };

    if (nutrientMap[key]) {
      return nutrientMap[key];
    }

    // Default formatting: replace underscores with spaces and capitalize each word
    return key.split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  useEffect(() => {
    if (recipeId) {
      const fetchRecipeDetail = async () => {
        try {
          const token = await AsyncStorage.getItem('access_token');
          const isLargeId = recipeId && recipeId > 100000;

          if (isSpoonacularRecipe || isLargeId) {
            try {
              const instructionsResponse = await axios.get(
                `${process.env.EXPO_PUBLIC_DOMAIN}/api/detect/get-recipe-instructions/${recipeId}`,
                {
                  headers: { Authorization: `Bearer ${token}` },
                  timeout: 10000,
                }
              );
              if (!instructionsResponse.data || !instructionsResponse.data.instructions) {
                throw new Error('Invalid response format from Spoonacular API');
              }
              const spoonacularRecipe = {
                ...recipe,
                instructions: instructionsResponse.data.instructions,
                steps: instructionsResponse.data.instructions.map(inst => ({
                  step_number: inst.step_number,
                  content: inst.instruction
                })),
                nutrients: recipe.nutrients || [],
                ingredients: recipe.ingredients || [],
                hideFavourite: true
              };
              setCustomRecipe(spoonacularRecipe);
            } catch (spoonacularError) {
              console.error('Spoonacular API error:', spoonacularError);
              setError(`Spoonacular API error: ${spoonacularError.response?.status} - ${spoonacularError.response?.data?.msg || spoonacularError.message}`);
            }
          } else {
            try {
              const response = await axios.get(
                `${process.env.EXPO_PUBLIC_DOMAIN}/api/recipe/${recipeId}`,
                {
                  headers: { Authorization: `Bearer ${token}` },
                }
              );
              setCustomRecipe(response.data);
              const favouritesResponse = await axios.get(
                `${process.env.EXPO_PUBLIC_DOMAIN}/api/recipe/favourites`,
                {
                  headers: { Authorization: `Bearer ${token}` },
                }
              );
              const isFavouriteRecipe = favouritesResponse.data.recipes.some(
                favRecipe => favRecipe.id_recipe === recipeId
              );
              setIsFavourite(isFavouriteRecipe);
            } catch (localError) {
              console.error('Local API error:', localError);
              setError(`Local API error: ${localError.response?.status} - ${localError.response?.data?.msg || localError.message}`);
            }
          }
        } catch (err) {
          setError('Unable to load recipe details');
        } finally {
          setLoading(false);
        }
      };
      fetchRecipeDetail();
    } else {
      setLoading(false);
    }
  }, [recipeId, isSpoonacularRecipe]);

  const toggleFavourite = async () => {
    try {
      const token = await AsyncStorage.getItem('access_token');
      const response = await axios.post(
        `${process.env.EXPO_PUBLIC_DOMAIN}/api/recipe/${recipeId}/favourite`,
        {},
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (response.data.is_favourite !== undefined) {
        setIsFavourite(response.data.is_favourite);
      }
    } catch (err) {
      setError('Unable to toggle favourite status');
    }
  };

  const handleTabPress = (tab) => {
    setActiveTab(tab);
  };

  if (loading) {
    return <ActivityIndicator size="large" color="#ee4d2d" />;
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  const displayRecipe = customRecipe || recipe;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header căn giữa */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerButton} onPress={() => navigation.goBack()}>
          <MaterialIcons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Dish details</Text>

        <TouchableOpacity
          style={styles.headerButton}
          onPress={customRecipe && !customRecipe.hideFavourite ? toggleFavourite : () => {}}
        >
          <MaterialIcons
            name={isFavourite ? 'favorite' : 'favorite-border'}
            size={28}
            color={isFavourite ? '#FF6B6B' : (customRecipe && !customRecipe.hideFavourite ? '#333' : '#CCC')}
          />
        </TouchableOpacity>
      </View>

      {/* Image with overlay */}
      <View style={styles.imageContainer}>
        <Image
          source={{
            uri: displayRecipe.image
              ? (isSpoonacularRecipe ? displayRecipe.image : `${process.env.EXPO_PUBLIC_DOMAIN}/api/file/get-file/recipes/${displayRecipe.image}`)
              : null
          }}
          style={styles.image}
          defaultSource={require('../assets/food-placeholder.png')}
        />
        <View style={styles.imageOverlay} />
      </View>

      {/* Title section with overlay effect */}
      <View style={styles.titleContainer}>
        <Text style={styles.title}>{displayRecipe.title || displayRecipe.name_recipe}</Text>
        <Text style={styles.subtitle}>Delicious and nutritious meal</Text>
      </View>

      {/* Tab Navigation */}
      <View style={styles.tabNavigation}>
        <TouchableOpacity
          style={[
            styles.tabItem,
            activeTab === 'ingredients' && styles.activeTab,
          ]}
          onPress={() => handleTabPress('ingredients')}
        >
          <Text style={[styles.tabText, activeTab === 'ingredients' && styles.activeTabText]}>
            🍎 Ingredients
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.tabItem,
            activeTab === 'nutrition' && styles.activeTab,
          ]}
          onPress={() => handleTabPress('nutrition')}
        >
          <Text style={[styles.tabText, activeTab === 'nutrition' && styles.activeTabText]}>
            🥗 Nutrition
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.tabItem,
            activeTab === 'instructions' && styles.activeTab,
          ]}
          onPress={() => handleTabPress('instructions')}
        >
          <Text style={[styles.tabText, activeTab === 'instructions' && styles.activeTabText]}>
            👨‍🍳 Instructions
          </Text>
        </TouchableOpacity>
      </View>

      {/* Tab Content */}
      <ScrollView style={styles.tabContent}>
        {activeTab === 'ingredients' && (
          <View style={styles.section}>
            {displayRecipe.ingredients && displayRecipe.ingredients.length > 0 ? (
              displayRecipe.ingredients.map((ingredient, index) => (
                <View key={index} style={styles.ingredientItem}>
                  <View style={styles.ingredientBadge}>
                    <Text style={styles.ingredientAmount}>
                      {ingredient.amount !== undefined ? ingredient.amount : (ingredient.quantity || 'N/A')}
                    </Text>
                    <Text style={styles.ingredientUnit}>
                      {ingredient.unit || 'unit'}
                    </Text>
                  </View>
                  <Text style={styles.ingredientName}>
                    {ingredient.name || ingredient.name_ingredient || 'Unknown ingredient'}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={styles.emptyText}>No ingredients information available</Text>
            )}
          </View>
        )}
        {activeTab === 'nutrition' && (
          <View style={styles.section}>
            {isSpoonacularRecipe ? (
              displayRecipe.nutrients && displayRecipe.nutrients.length > 0 ? (
                displayRecipe.nutrients.map((nutrient, index) => (
                  <View key={index} style={styles.nutrientItem}>
                    <Text style={styles.nutrientName}>{nutrient.name}</Text>
                    <Text style={styles.nutrientAmount}>
                      {nutrient.amount ? nutrient.amount.toFixed(2) : 0} {nutrient.unit}
                    </Text>
                    <Text style={styles.nutrientPercentage}>
                      ({nutrient.percentOfDailyNeeds ? nutrient.percentOfDailyNeeds.toFixed(2) : 0}%)
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={styles.emptyText}>No nutrition information available</Text>
              )
            ) : (
              <>
                {displayRecipe.nutrition && Object.keys(displayRecipe.nutrition).length > 0 ? (
                  Object.keys(displayRecipe.nutrition).map((key, index) => {
                    // Add units for nutrients
                    const getUnit = (nutrientKey) => {
                      const unitMap = {
                        'fat': 'g',
                        'protein': 'g',
                        'carbohydrates': 'g',
                        'sugar': 'g',
                        'fiber': 'g',
                        'calories': 'kcal',
                        'cholesterol': 'mg',
                        'sodium': 'mg',
                        'saturated_fat': 'g',
                        'alcohol': 'g'
                      };
                      return unitMap[nutrientKey.toLowerCase()] || '';
                    };

                    const unit = getUnit(key);
                    const value = displayRecipe.nutrition[key] || 0;

                    return (
                      <View key={index} style={styles.nutrientItem}>
                        <Text style={styles.nutrientName}>{formatNutrientName(key)}</Text>
                        <Text style={styles.nutrientAmount}>
                          {value}{unit && ` ${unit}`}
                        </Text>
                      </View>
                    );
                  })
                ) : (
                  <Text style={styles.emptyText}>No nutrition information available</Text>
                )}

                {/* Vitamin info */}
                {displayRecipe.vitamins && Object.keys(Array.isArray(displayRecipe.vitamins) ? displayRecipe.vitamins[0] || {} : displayRecipe.vitamins).length > 0 && (
  <>
    <Text style={[styles.nutrientName, { marginTop: 16, fontWeight: 'bold' }]}>Vitamins</Text>
    {Object.keys(Array.isArray(displayRecipe.vitamins) ? displayRecipe.vitamins[0] : displayRecipe.vitamins).map((key, index) => {
      const vitaminUnit = getVitaminUnit(key);
      const vitaminValue = Array.isArray(displayRecipe.vitamins) ? displayRecipe.vitamins[0][key] : displayRecipe.vitamins[key];

      return (
        <View key={index} style={styles.nutrientItem}>
          <Text style={styles.nutrientName}>{formatVitaminName(key)}</Text>
          <Text style={styles.nutrientAmount}>
            {vitaminValue}{vitaminUnit && ` ${vitaminUnit}`}
          </Text>
        </View>
      );
    })}
  </>
)}
              </>
            )}
          </View>
        )}
        {activeTab === 'instructions' && (
          <View style={styles.section}>
            {isSpoonacularRecipe ? (
              displayRecipe.instructions && displayRecipe.instructions.length > 0 ? (
                displayRecipe.instructions.map((step, index) => (
                  <View key={index} style={styles.instructionItem}>
                    <View style={styles.instructionNumber}>
                      <Text style={styles.instructionNumberText}>{step.step_number}</Text>
                    </View>
                    <Text style={styles.instructionText}>{step.instruction}</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.emptyText}>No instructions available</Text>
              )
            ) : (
              displayRecipe.steps && displayRecipe.steps.length > 0 ? (
                displayRecipe.steps.map((step, index) => (
                  <View key={index} style={styles.instructionItem}>
                    <View style={styles.instructionNumber}>
                      <Text style={styles.instructionNumberText}>{step.step_number}</Text>
                    </View>
                    <Text style={styles.instructionText}>{step.content}</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.emptyText}>No instructions available</Text>
              )
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAFA',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  headerButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: '#F8F9FA',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2D3436',
    flex: 1,
    textAlign: 'center',
  },
  placeholder: {
    width: 28,
    height: 28,
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: 280,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(73, 204, 118, 0.15)',
  },
  titleContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFF',
    marginTop: -20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2D3436',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  tabNavigation: {
    flexDirection: 'row',
    backgroundColor: '#FFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 16,
    marginHorizontal: 4,
  },
  activeTab: {
    backgroundColor: '#49CC76',
    shadowColor: '#49CC76',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  activeTabText: {
    color: '#FFF',
  },
  tabContent: {
    flex: 1,
    backgroundColor: '#FFF',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2D3436',
    marginBottom: 16,
    marginTop: 8,
  },
  ingredientItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  ingredientBadge: {
    backgroundColor: '#49CC76',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 16,
    minWidth: 80,
    alignItems: 'center',
  },
  ingredientAmount: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FFF',
  },
  ingredientUnit: {
    fontSize: 12,
    color: '#E8F5E9',
    marginTop: 2,
  },
  ingredientName: {
    fontSize: 16,
    color: '#2D3436',
    fontWeight: '500',
    flex: 1,
  },
  nutrientItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8F9FA',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  nutrientName: {
    fontSize: 16,
    color: '#2D3436',
    fontWeight: '500',
    flex: 1,
  },
  nutrientAmount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#49CC76',
    marginRight: 8,
  },
  nutrientPercentage: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  instructionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F8F9FA',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  instructionNumber: {
    backgroundColor: '#49CC76',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 16,
    minWidth: 40,
    alignItems: 'center',
    shadowColor: '#49CC76',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  instructionNumberText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFF',
  },
  instructionText: {
    fontSize: 16,
    color: '#2D3436',
    lineHeight: 24,
    flex: 1,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginTop: 40,
    fontStyle: 'italic',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FAFAFA',
  },
  errorText: {
    color: '#E74C3C',
    fontSize: 16,
    padding: 16,
    textAlign: 'center',
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FAFAFA',
  },
});
