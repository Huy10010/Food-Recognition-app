import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Animated,
  PanResponder
} from 'react-native';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

// Swipeable Item Component
const SwipeableItem = ({ item, onEdit, onDelete, navigation }) => {
  const pan = useState(new Animated.ValueXY())[0];
  const [isSwiped, setIsSwiped] = useState(false);
  const buttonOpacity = pan.x.interpolate({
    inputRange: [-120, -10, 0],
    outputRange: [1, 1, 0],
    extrapolate: 'clamp',
  });

  const panResponder = useState(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        // Only respond to horizontal swipes
        return Math.abs(gestureState.dx) > Math.abs(gestureState.dy) && Math.abs(gestureState.dx) > 10;
      },
      onMoveShouldSetPanResponderCapture: (evt, gestureState) => {
        // Capture the gesture if it's clearly horizontal
        return Math.abs(gestureState.dx) > Math.abs(gestureState.dy) && Math.abs(gestureState.dx) > 10;
      },
      onPanResponderGrant: () => {
        pan.setOffset({
          x: pan.x._value,
          y: 0
        });
      },
      onPanResponderMove: (evt, gestureState) => {
        if (gestureState.dx < 0) { // Only allow left swipe
          pan.x.setValue(gestureState.dx);
        }
      },
      onPanResponderRelease: (evt, gestureState) => {
        pan.flattenOffset();

        if (gestureState.dx < -50) { // Lower threshold for easier swipe
          Animated.spring(pan, {
            toValue: { x: -100, y: 0 },
            useNativeDriver: false,
          }).start(() => setIsSwiped(true));
        } else {
          Animated.spring(pan, {
            toValue: { x: 0, y: 0 },
            useNativeDriver: false,
          }).start(() => setIsSwiped(false));
        }
      },
      onPanResponderTerminate: () => {
        // Reset position if gesture is terminated
        Animated.spring(pan, {
          toValue: { x: 0, y: 0 },
          useNativeDriver: false,
        }).start(() => setIsSwiped(false));
      },
    })
  )[0];

  const confirmDelete = () => {
    Alert.alert(
      'Confirm Deletion',
      'Are you sure you want to delete this contribution?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: () => {
            Animated.spring(pan, {
              toValue: { x: 0, y: 0 },
              useNativeDriver: false,
            }).start(() => setIsSwiped(false));
          }
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => onDelete(item.id_recipe)
        }
      ]
    );
  };

  return (
    <View style={styles.swipeableContainer}>
      {/* Action buttons (always rendered, behind the card) */}
      <Animated.View style={[styles.swipeActions, { opacity: buttonOpacity, pointerEvents: isSwiped ? 'auto' : 'none' }]}>
        <TouchableOpacity
          style={[styles.swipeActionButton, styles.editActionButton]}
          onPress={() => onEdit(item)}
        >
          <Ionicons name="create" size={24} color="white" />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.swipeActionButton, styles.deleteActionButton]}
          onPress={confirmDelete}
        >
          <Ionicons name="trash" size={24} color="white" />
        </TouchableOpacity>
      </Animated.View>

      {/* Main content */}
      <Animated.View
        style={[
          styles.recipeCard,
          {
            transform: [{ translateX: pan.x }],
          },
        ]}
        {...panResponder.panHandlers}
      >
        <TouchableOpacity
          style={styles.recipeContent}
          onPress={() => {
            if (isSwiped) {
              Animated.spring(pan, {
                toValue: { x: 0, y: 0 },
                useNativeDriver: false,
              }).start(() => setIsSwiped(false));
            } else {
              navigation.navigate('RecipeDetail', { recipeId: item.id_recipe });
            }
          }}
          activeOpacity={0.7}
        >
          <Image
            source={{
              uri: item.image
                ? `${process.env.EXPO_PUBLIC_DOMAIN}api/file/get-file/recipes/${item.image}`
                : null,
            }}
            style={styles.recipeImage}
            defaultSource={require('../assets/food-placeholder.png')}
          />
          <View style={styles.recipeInfo}>
            <Text style={styles.recipeName} numberOfLines={2}>{item.name_recipe}</Text>
            <Text
              style={[
                styles.recipeType,
                item.accept_contribution ? styles.approvedStatus : styles.pendingStatus,
              ]}
            >
              {item.accept_contribution ? 'Approved' : 'Waiting Review'}
            </Text>
          </View>
          {item.accept_contribution && (
            <Ionicons name="checkmark-circle" size={24} color="green" style={styles.tickIcon} />
          )}
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

const ContributionScreen = () => {
  const navigation = useNavigation();
  const [contributions, setContributions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchContributions = async () => {
    try {
      const token = await AsyncStorage.getItem('access_token');
      const response = await axios.get(
        `${process.env.EXPO_PUBLIC_DOMAIN}api/recipe/contributions`,
        {
          headers: { 'Authorization': `Bearer ${token}` }
        }
      );
      setContributions(response.data.contributions);
      setLoading(false);
    } catch (err) {
      setLoading(false);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      fetchContributions();
    }, []) 
  );

  const handleRefresh = () => {
    setRefreshing(true);
    fetchContributions().then(() => setRefreshing(false));
  };

  const confirmDelete = (id_recipe) => {
    Alert.alert(
      'Confirm Deletion',
      'Are you sure you want to delete this contribution?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: () => setSelectedContribution(null)
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => handleDelete(id_recipe)
        }
      ]
    );
  };

  const handleDelete = async (id_recipe) => {
    try {
      const token = await AsyncStorage.getItem('access_token');
      await axios.delete(
        `${process.env.EXPO_PUBLIC_DOMAIN}api/recipe/delete/${id_recipe}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      setContributions(contributions.filter((item) => item.id_recipe !== id_recipe));
      setSelectedContribution(null);
    } catch (err) {
      setError('Unable to delete contribution');
    }
  };

  const handleEdit = (recipe) => {
    navigation.navigate('AddRecipeContribution', {
      editMode: true,
      recipeData: recipe
    });
  };

  const renderContributionItem = ({ item }) => (
    <SwipeableItem
      item={item}
      onEdit={handleEdit}
      onDelete={handleDelete}
      navigation={navigation}
    />
  );

  const renderContent = () => {
    if (loading) {
      return <ActivityIndicator size="large" color="#ee4d2d" />;
    }

    if (contributions.length === 0) {
      return (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No contributions yet</Text>
          <Text style={styles.emptySubtext}>Feel free to add your recipes</Text>
        </View>
      );
    }

    return (
      <FlatList
        data={contributions}
        renderItem={renderContributionItem}
        keyExtractor={(item) => item.id_recipe.toString()}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={['#ee4d2d']}
          />
        }
      />
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Image
            source={require('../assets/arrow_back.png')}
            style={styles.backIcon}
          />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Contributions</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => navigation.navigate('AddRecipeContribution')}
        >
          <Ionicons name="add" size={24} color="#ee4d2d" />
        </TouchableOpacity>
      </View>
      {renderContent()}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f8f8',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  addButton: {
   
    padding: 8,
  },
  backButton: {
    marginRight: 16,
  },
  backIcon: {
    width: 24,
    height: 24,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  recipeCard: {
    backgroundColor: 'white',
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 8,
    elevation: 0,
    overflow: 'visible',
  },
  recipeContent: {
    flexDirection: 'row',
    padding: 12,
    alignItems: 'center',
  },
  recipeContentContainer: {
    backgroundColor: 'white',
    borderRadius: 8,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 12,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  editButton: {
    backgroundColor: '#4CAF50',
  },
  deleteButton: {
    backgroundColor: '#F44336',
    borderWidth: 1,
    borderColor: 'black',
  },
  recipeImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginRight: 12,
  },
  recipeInfo: {
    flex: 1,
  },
  recipeName: {
    fontSize: 16,
    fontWeight: '600',
  },
  recipeType: {
    fontSize: 14,
    marginTop: 4,
  },
  approvedStatus: {
    color: '#4CAF50',
  },
  pendingStatus: {
    color: '#FFC107',
  },
  tickIcon: { 
    marginLeft: 8,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
  },
  swipeableContainer: {
    position: 'relative',
  },
  swipeActions: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f8f8',
    width: 120,
    justifyContent: 'center',
    zIndex: 1,
  },
  swipeActionButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 5,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  editActionButton: {
    backgroundColor: '#4CAF50',
  },
  deleteActionButton: {
    backgroundColor: '#F44336',
  },

});

export default ContributionScreen;
