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
        `${process.env.EXPO_PUBLIC_DOMAIN}api/recipe/${recipeId}/favourite`,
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
        <View style={styles.headerSide}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <MaterialIcons name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
        </View>
        <View style={styles.headerTitleWrapper}>
          <Text style={styles.headerTitle}>Dish details</Text>
        </View>
        <View style={styles.headerSide}>
          {customRecipe && !customRecipe.hideFavourite ? (
            <TouchableOpacity style={styles.favouriteButton} onPress={toggleFavourite}>
              <MaterialIcons
                name={isFavourite ? 'favorite' : 'favorite-border'}
                size={28}
                color={isFavourite ? '#FF6B6B' : '#333'}
              />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
      <Image
        source={{
          uri: displayRecipe.image
            ? (isSpoonacularRecipe ? displayRecipe.image : `${process.env.EXPO_PUBLIC_DOMAIN}/api/file/get-file/recipes/${displayRecipe.image}`)
            : null
        }}
        style={styles.image}
        defaultSource={require('../assets/food-placeholder.png')}
      />
      <Text style={styles.title}>{displayRecipe.title || displayRecipe.name_recipe}</Text>

      {/* Tab Navigation */}
      <View style={styles.tabNavigation}>
        <TouchableOpacity
          style={[
            styles.tabItem,
            activeTab === 'ingredients' && styles.activeTab,
          ]}
          onPress={() => handleTabPress('ingredients')}
        >
          <Text style={styles.tabText}>Ingredients</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.tabItem,
            activeTab === 'nutrition' && styles.activeTab,
          ]}
          onPress={() => handleTabPress('nutrition')}
        >
          <Text style={styles.tabText}>Nutrition</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.tabItem,
            activeTab === 'instructions' && styles.activeTab,
          ]}
          onPress={() => handleTabPress('instructions')}
        >
          <Text style={styles.tabText}>Instructions</Text>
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
                  Object.keys(displayRecipe.nutrition).map((key, index) => (
                    <View key={index} style={styles.nutrientItem}>
                      <Text style={styles.nutrientName}>{key.charAt(0).toUpperCase() + key.slice(1)}</Text>
                      <Text style={styles.nutrientAmount}>{displayRecipe.nutrition[key] || 0}</Text>
                    </View>
                  ))
                ) : (
                  <Text style={styles.emptyText}>No nutrition information available</Text>
                )}

                {/* Vitamin info */}
                {displayRecipe.vitamins && Object.keys(Array.isArray(displayRecipe.vitamins) ? displayRecipe.vitamins[0] || {} : displayRecipe.vitamins).length > 0 && (
  <>
    <Text style={[styles.nutrientName, { marginTop: 16, fontWeight: 'bold' }]}>Vitamins</Text>
    {Object.keys(Array.isArray(displayRecipe.vitamins) ? displayRecipe.vitamins[0] : displayRecipe.vitamins).map((key, index) => (
      <View key={index} style={styles.nutrientItem}>
        <Text style={styles.nutrientName}>{key.charAt(0).toUpperCase() + key.slice(1)}</Text>
        <Text style={styles.nutrientAmount}>
          {Array.isArray(displayRecipe.vitamins) ? displayRecipe.vitamins[0][key] : displayRecipe.vitamins[key]}
        </Text>
      </View>
    ))}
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
    backgroundColor: '#F8F9FA',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
  },
  headerSide: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  favouriteButton: {
    padding: 8,
  },
  backButton: {
    padding: 8,
  },
  image: {
    width: '100%',
    height: 300,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginVertical: 16,
    paddingHorizontal: 16,
  },
  tabNavigation: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  tabItem: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#FF6B6B',
  },
  tabText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  tabContent: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  section: {
    marginVertical: 12,
  },
  ingredientItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 6,
  },
  ingredientBadge: {
    backgroundColor: '#F0F0F0',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    marginRight: 12,
    width: 120,
  },
  ingredientAmount: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  ingredientUnit: {
    fontSize: 14,
    color: '#666',
  },
  ingredientName: {
    fontSize: 16,
  },
  nutrientItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 6,
  },
  nutrientName: {
    fontSize: 16,
    flex: 1,
  },
  nutrientAmount: {
    fontSize: 16,
    fontWeight: 'bold',
    marginHorizontal: 8,
  },
  nutrientPercentage: {
    fontSize: 14,
    color: '#666',
  },
  instructionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginVertical: 12,
  },
  instructionNumber: {
    backgroundColor: '#FF6B6B',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginRight: 12,
  },
  instructionNumberText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFF',
  },
  instructionText: {
    fontSize: 16,
    flex: 1,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginTop: 20,
    fontStyle: 'italic',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: 'red',
    fontSize: 16,
    padding: 16,
    textAlign: 'center',
  },
});