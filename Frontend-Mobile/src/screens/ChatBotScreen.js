import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Text,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  Image,
  AppState,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialIcons } from '@expo/vector-icons';

export default function ChatBotScreen() {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const flatListRef = useRef(null);
  const navigation = useNavigation();
  const appState = useRef(AppState.currentState);
  const [userId, setUserId] = useState(null);

  const getUserId = async () => {
    try {
      const token = await AsyncStorage.getItem('access_token');
      if (token) {
        // Decode JWT to get user ID (simple decode, not secure but for client-side)
        const payload = JSON.parse(atob(token.split('.')[1]));
        return payload.sub || payload.id_user || payload.user_id;
      }
    } catch (error) {
      console.error('Error getting user ID:', error);
    }
    return null;
  };

  const getChatMessagesKey = () => {
    return userId ? `chat_messages_${userId}` : 'chat_messages';
  };

  const saveMessages = async (msgs) => {
    try {
      const key = getChatMessagesKey();
      await AsyncStorage.setItem(key, JSON.stringify(msgs));
    } catch (error) {
      console.error('Error saving messages:', error);
    }
  };

  const loadMessages = async () => {
    try {
      const key = getChatMessagesKey();
      const savedMessages = await AsyncStorage.getItem(key);
      if (savedMessages) {
        setMessages(JSON.parse(savedMessages));
      } else {
        // If no saved messages, set initial message
        const initialMessages = [
          {
            id: '1',
            text: 'Hello! I\'m your food assistant. Ask me anything about recipes, nutrition, or cooking tips!',
            isUser: false,
          },
        ];
        setMessages(initialMessages);
        saveMessages(initialMessages);
      }
    } catch (error) {
      console.error('Error loading messages:', error);
      // Fallback to initial message
      const initialMessages = [
        {
          id: '1',
          text: 'Hello! I\'m your food assistant. Ask me anything about recipes, nutrition, or cooking tips!',
          isUser: false,
        },
      ];
      setMessages(initialMessages);
    }
  };

  const clearMessages = async () => {
    try {
      const key = getChatMessagesKey();
      await AsyncStorage.removeItem(key);
    } catch (error) {
      console.error('Error clearing messages:', error);
    }
  };

  useEffect(() => {
    const initializeUser = async () => {
      const id = await getUserId();
      setUserId(id);
    };
    initializeUser();
  }, []);

  useEffect(() => {
    if (userId !== null) {
      loadMessages();
    }
  }, [userId]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (appState.current === 'active' && nextAppState === 'background') {
        // App is going to background, clear messages
        clearMessages();
      }
      appState.current = nextAppState;
    });

    return () => {
      subscription?.remove();
    };
  }, [userId]);

  const sendMessage = async () => {
    if (!inputText.trim() || loading) return;

    const userMessage = {
      id: Date.now().toString(),
      text: inputText.trim(),
      isUser: true,
    };

    setMessages(prev => {
      const newMsgs = [...prev, userMessage];
      saveMessages(newMsgs);
      return newMsgs;
    });
    setInputText('');
    setLoading(true);

    try {
      const token = await AsyncStorage.getItem('access_token');
      const response = await axios.post(
        `${process.env.EXPO_PUBLIC_DOMAIN}api/chat/chat`,
        { message: userMessage.text },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const botMessage = {
        id: (Date.now() + 1).toString(),
        text: response.data.response,
        isUser: false,
      };

      setMessages(prev => {
        const newMsgs = [...prev, botMessage];
        saveMessages(newMsgs);
        return newMsgs;
      });
    } catch (error) {
      console.error('Chat error:', error);
      const errorMessage = {
        id: (Date.now() + 1).toString(),
        text: 'Sorry, I couldn\'t process your message. Please try again.',
        isUser: false,
      };
      setMessages(prev => {
        const newMsgs = [...prev, errorMessage];
        saveMessages(newMsgs);
        return newMsgs;
      });
    } finally {
      setLoading(false);
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  };

  const renderMessage = ({ item }) => (
    <View style={[
      styles.messageContainer,
      item.isUser ? styles.userMessage : styles.botMessage
    ]}>
      {!item.isUser && (
        <Image
          source={require('../assets/chef.png')}
          style={styles.botAvatar}
        />
      )}
      <View style={[
        styles.messageBubble,
        item.isUser ? styles.userBubble : styles.botBubble
      ]}>
        <Text style={[
          styles.messageText,
          item.isUser ? styles.userText : styles.botText
        ]}>
          {item.text}
        </Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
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
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Food Assistant</Text>
          <Text style={styles.headerSubtitle}>Your AI cooking companion</Text>
        </View>
      </View>

      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={item => item.id}
        style={styles.messagesList}
        contentContainerStyle={styles.messagesContainer}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
      />

      {loading && (
        <View style={styles.typingIndicator}>
          <Text style={styles.typingText}>Assistant is typing...</Text>
        </View>
      )}

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.inputContainer}
      >
        <View style={styles.inputWrapper}>
          <TextInput
            style={styles.textInput}
            value={inputText}
            onChangeText={setInputText}
            placeholder="Ask about recipes, nutrition..."
            placeholderTextColor="#999"
            multiline
            maxLength={500}
          />
          <TouchableOpacity
            style={[styles.sendButton, (!inputText.trim() || loading) && styles.sendButtonDisabled]}
            onPress={sendMessage}
            disabled={!inputText.trim() || loading}
          >
            <MaterialIcons
              name="send"
              size={24}
              color={inputText.trim() && !loading ? '#fff' : '#ccc'}
            />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f8f8',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  backButton: {
    marginRight: 16,
  },
  backIcon: {
    width: 24,
    height: 24,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#49cc76',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  messagesList: {
    flex: 1,
  },
  messagesContainer: {
    padding: 16,
  },
  messageContainer: {
    flexDirection: 'row',
    marginBottom: 16,
    alignItems: 'flex-end',
  },
  userMessage: {
    justifyContent: 'flex-end',
  },
  botMessage: {
    justifyContent: 'flex-start',
  },
  botAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 8,
  },
  messageBubble: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: 18,
  },
  userBubble: {
    backgroundColor: '#49cc76',
    marginLeft: 40,
  },
  botBubble: {
    backgroundColor: '#fff',
    marginRight: 40,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 20,
  },
  userText: {
    color: '#fff',
  },
  botText: {
    color: '#333',
  },
  typingIndicator: {
    padding: 16,
    alignItems: 'center',
  },
  typingText: {
    color: '#666',
    fontStyle: 'italic',
  },
  inputContainer: {
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 16,
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginRight: 12,
    maxHeight: 100,
    fontSize: 16,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#49cc76',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#f0f0f0',
  },
});
