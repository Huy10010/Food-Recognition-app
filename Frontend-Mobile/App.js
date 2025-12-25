import React from 'react'
import { BackHandler } from 'react-native'
import { Provider } from 'react-native-paper'
import { NavigationContainer } from '@react-navigation/native'
import { createStackNavigator } from '@react-navigation/stack'
import { theme } from './src/core/theme'

// Polyfill BackHandler for compatibility with libraries using old API
if (!BackHandler.removeEventListener) {
  BackHandler.removeEventListener = (eventType, handler) => {
    console.warn('BackHandler.removeEventListener is deprecated. Use subscription.remove() instead.');
  };
}
import {
  StartScreen,
  LoginScreen,
  RegisterScreen,
  ResetPasswordScreen,
  Dashboard,
  CameraScreen,
  RecipeRecommendationsScreen,
  RecipeDetailScreen,
  ContributionScreen,
  FavouritesScreen,
  ChatBotScreen,
  AddRecipeContributionScreen,
  ListRecipesScreen,
  UserInfoScreen,
} from './src/screens'

const Stack = createStackNavigator()

export default function App() {
  return (
    <Provider theme={theme}>
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName="StartScreen"
          screenOptions={{
            headerShown: false,
          }}
        >
          <Stack.Screen name="StartScreen" component={StartScreen} />
          <Stack.Screen name="LoginScreen" component={LoginScreen} />
          <Stack.Screen name="RegisterScreen" component={RegisterScreen} />
          <Stack.Screen name="Dashboard" component={Dashboard} />
          <Stack.Screen
  name="ChatBot"
  component={ChatBotScreen}
/>

          <Stack.Screen name="ListRecipes" component={ListRecipesScreen} />
          <Stack.Screen name="Camera" component={CameraScreen} />
          <Stack.Screen name="Contribution" component={ContributionScreen} />
          <Stack.Screen name="AddRecipeContribution" component={AddRecipeContributionScreen} />
          <Stack.Screen name="Favourites" component={FavouritesScreen} />
          <Stack.Screen name="UserInfo" component={UserInfoScreen} />
          <Stack.Screen name="RecipeRecommendations" component={RecipeRecommendationsScreen} />
          <Stack.Screen name="RecipeDetail" component={RecipeDetailScreen} />
          <Stack.Screen
            name="ResetPasswordScreen"
            component={ResetPasswordScreen}
          />
          
        </Stack.Navigator>
      </NavigationContainer>
    </Provider>
  )
}
