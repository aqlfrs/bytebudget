import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { supabase } from '../../supabase';

const CATEGORIES = ['Food', 'Transport', 'Bills', 'Shopping', 'Other'];

export default function App() {
  // Auth States
  const [session, setSession] = useState<any>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);

  // Application States
  const [expenses, setExpenses] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('Food');
  const [monthlyBudget, setMonthlyBudget] = useState('500');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  // Check authentication session on startup
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) fetchExpenses(session.user.id);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) fetchExpenses(session.user.id);
      else setExpenses([]);
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  // 1. AUTHENTICATION LOGIC
  const handleAuth = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please enter both email and password.');
      return;
    }
    setAuthLoading(true);
    if (isSignUp) {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) Alert.alert('Sign Up Failed', error.message);
      else Alert.alert('Success', 'Account created! You are now logged in.');
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) Alert.alert('Login Failed', error.message);
    }
    setAuthLoading(false);
  };

  const handleSignOut = () => {
    supabase.auth.signOut();
  };

  // 2. READ EXPENSES
  const fetchExpenses = async (userId: string) => {
    setLoading(true);
    const { data, error } = await supabase
      .from('expenses')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) Alert.alert('Error fetching', error.message);
    else setExpenses(data || []);
    setLoading(false);
  };

  // 3. CREATE & UPDATE
  const handleSave = async () => {
    if (!name || !price) {
      Alert.alert('Missing Input', 'Please fill in both name and price.');
      return;
    }

    const priceNum = parseFloat(price);

    if (editingId) {
      const { error } = await supabase
        .from('expenses')
        .update({ name, price: priceNum, category })
        .eq('id', editingId);

      if (error) Alert.alert('Error updating', error.message);
      else {
        clearForm();
        if (session) fetchExpenses(session.user.id);
      }
    } else {
      const { error } = await supabase
        .from('expenses')
        .insert([{ name, price: priceNum, category, user_id: session?.user?.id }]);

      if (error) Alert.alert('Error adding', error.message);
      else {
        clearForm();
        if (session) fetchExpenses(session.user.id);
      }
    }
  };

  // 4. DELETE
  const handleDelete = async (id: number) => {
    const { error } = await supabase.from('expenses').delete().eq('id', id);
    if (error) Alert.alert('Error deleting', error.message);
    else if (session) fetchExpenses(session.user.id);
  };

  const startEdit = (item: any) => {
    setEditingId(item.id);
    setName(item.name);
    setPrice(item.price.toString());
    setCategory(item.category || 'Food');
  };

  const clearForm = () => {
    setName('');
    setPrice('');
    setCategory('Food');
    setEditingId(null);
  };

  // Calculations & Visualization helpers
  const totalSpent = expenses.reduce((sum, item) => sum + (parseFloat(item.price) || 0), 0);
  const budgetNum = parseFloat(monthlyBudget) || 1;
  const budgetPercentage = Math.min(Math.round((totalSpent / budgetNum) * 100), 100);

  // 5. EXPORT CLEAN PDF
  const exportReport = async () => {
    if (expenses.length === 0) {
      Alert.alert('No Expenses', 'There are no expenses to export.');
      return;
    }

    const today = new Date().toLocaleDateString('en-MY', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    const tableRows = expenses
      .map(
        (item) => `
        <tr>
          <td style="padding: 10px; border-bottom: 1px solid #edf2f7;">${item.name}</td>
          <td style="padding: 10px; border-bottom: 1px solid #edf2f7; color: #718096;">${item.category || 'Food'}</td>
          <td style="padding: 10px; border-bottom: 1px solid #edf2f7; text-align: right; font-weight: bold;">RM ${parseFloat(item.price).toFixed(2)}</td>
        </tr>
      `
      )
      .join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>ByteBudget Expense Report</title>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; padding: 30px; color: #2d3748; }
            .header { border-bottom: 2px solid #3182ce; padding-bottom: 10px; margin-bottom: 20px; display: flex; justify-content: space-between; }
            .summary-card { background: #ebf8ff; border: 1px solid #bee3f8; border-radius: 8px; padding: 15px; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; }
            th { background-color: #f7fafc; padding: 10px; text-align: left; border-bottom: 2px solid #e2e8f0; }
            th.price-col { text-align: right; }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>🍔 ByteBudget Expense Report</h2>
            <div>Date: ${today}</div>
          </div>
          <div class="summary-card">
            <div>User: <strong>${session?.user?.email}</strong></div>
            <div>Total Spent: <strong>RM ${totalSpent.toFixed(2)}</strong> / Budget: RM ${budgetNum.toFixed(2)}</div>
          </div>
          <table>
            <thead>
              <tr><th>Item</th><th>Category</th><th class="price-col">Price</th></tr>
            </thead>
            <tbody>${tableRows}</tbody>
          </table>
        </body>
      </html>
    `;

    try {
      if (Platform.OS === 'web') {
        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(htmlContent);
          printWindow.document.close();
          printWindow.focus();
          setTimeout(() => {
            printWindow.print();
            printWindow.close();
          }, 300);
        }
      } else {
        const { uri } = await Print.printToFileAsync({ html: htmlContent });
        await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
      }
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  };

  // IF NOT LOGGED IN: SHOW AUTH SCREEN
  if (!session) {
    return (
      <SafeAreaView style={styles.authContainer}>
        <Text style={styles.title}>🍔 ByteBudget</Text>
        <Text style={styles.subtitle}>{isSignUp ? 'Create an Account' : 'Welcome Back'}</Text>

        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="Email Address"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          {authLoading ? (
            <ActivityIndicator color="#007AFF" />
          ) : (
            <TouchableOpacity style={styles.button} onPress={handleAuth}>
              <Text style={styles.buttonText}>{isSignUp ? 'Sign Up' : 'Log In'}</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={{ marginTop: 15 }} onPress={() => setIsSignUp(!isSignUp)}>
            <Text style={{ textAlign: 'center', color: '#007AFF' }}>
              {isSignUp ? 'Already have an account? Log In' : "Don't have an account? Sign Up"}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // IF LOGGED IN: SHOW DASHBOARD
  return (
    <SafeAreaView style={styles.container}>
      {/* Header bar */}
      <View style={styles.topHeader}>
        <Text style={styles.userEmail}>👤 {session.user.email}</Text>
        <TouchableOpacity style={styles.logoutBtn} onPress={handleSignOut}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.title}>🍔 ByteBudget</Text>

      {/* Budget & Visual Bar Card */}
      <View style={styles.summaryCard}>
        <View style={styles.budgetRow}>
          <Text style={styles.summaryTitle}>Monthly Budget (RM):</Text>
          <TextInput
            style={styles.budgetInput}
            keyboardType="numeric"
            value={monthlyBudget}
            onChangeText={setMonthlyBudget}
          />
        </View>
        <Text style={styles.summaryAmount}>
          RM {totalSpent.toFixed(2)} / RM {budgetNum.toFixed(2)}
        </Text>

        {/* Visual Progress Bar */}
        <View style={styles.progressBarBg}>
          <View
            style={[
              styles.progressBarFill,
              {
                width: `${budgetPercentage}%`,
                backgroundColor: budgetPercentage >= 100 ? '#dc3545' : '#28a745',
              },
            ]}
          />
        </View>
        <Text style={styles.progressText}>{budgetPercentage}% of budget used</Text>
      </View>

      {/* Expense Input Form */}
      <View style={styles.form}>
        <TextInput
          style={styles.input}
          placeholder="Meal / Item Name (e.g. Nasi Lemak)"
          value={name}
          onChangeText={setName}
        />
        <TextInput
          style={styles.input}
          placeholder="Price (RM)"
          keyboardType="numeric"
          value={price}
          onChangeText={setPrice}
        />

        {/* Category Pill Selectors */}
        <Text style={{ fontWeight: '600', marginBottom: 5 }}>Select Category:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[
                styles.categoryPill,
                category === cat && styles.categoryPillActive,
              ]}
              onPress={() => setCategory(cat)}
            >
              <Text style={category === cat ? styles.categoryTextActive : styles.categoryText}>
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <TouchableOpacity style={styles.button} onPress={handleSave}>
          <Text style={styles.buttonText}>{editingId ? 'Update Expense' : 'Add Expense'}</Text>
        </TouchableOpacity>
        {editingId && (
          <TouchableOpacity style={styles.cancelButton} onPress={clearForm}>
            <Text style={styles.cancelText}>Cancel Edit</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Export Report Button */}
      <TouchableOpacity style={styles.exportButton} onPress={exportReport}>
        <Text style={styles.exportButtonText}>📄 Export PDF Report</Text>
      </TouchableOpacity>

      {/* Expense List */}
      {loading ? (
        <ActivityIndicator size="large" color="#007AFF" />
      ) : (
        <FlatList
          data={expenses}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <View style={styles.itemRow}>
              <View>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemCategory}>{item.category || 'Food'}</Text>
              </View>
              <View style={styles.actions}>
                <Text style={styles.itemPrice}>RM {parseFloat(item.price).toFixed(2)}</Text>
                <TouchableOpacity onPress={() => startEdit(item)}>
                  <Text style={styles.editBtn}>✏️</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDelete(item.id)}>
                  <Text style={styles.deleteBtn}>🗑️</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  authContainer: { flex: 1, padding: 20, justifyContent: 'center', backgroundColor: '#f5f5f5' },
  subtitle: { fontSize: 18, textAlign: 'center', marginBottom: 20, color: '#666' },
  topHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  userEmail: { fontSize: 13, color: '#555' },
  logoutBtn: { backgroundColor: '#e2e8f0', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  logoutText: { fontSize: 12, color: '#333', fontWeight: 'bold' },
  container: { flex: 1, padding: 20, backgroundColor: '#f5f5f5', marginTop: 20 },
  title: { fontSize: 28, fontWeight: 'bold', marginBottom: 10, textAlign: 'center', color: '#333' },
  form: { backgroundColor: '#fff', padding: 15, borderRadius: 10, marginBottom: 15 },
  input: { borderWidth: 1, borderColor: '#ddd', padding: 10, borderRadius: 8, marginBottom: 10 },
  categoryPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: '#eee', marginRight: 8 },
  categoryPillActive: { backgroundColor: '#007AFF' },
  categoryText: { color: '#333', fontSize: 12 },
  categoryTextActive: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  button: { backgroundColor: '#28a745', padding: 12, borderRadius: 8, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: 'bold' },
  cancelButton: { marginTop: 8, alignItems: 'center' },
  cancelText: { color: '#dc3545' },
  summaryCard: { backgroundColor: '#007AFF', padding: 15, borderRadius: 10, marginBottom: 15 },
  summaryTitle: { color: '#fff', fontSize: 14 },
  budgetRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  budgetInput: { backgroundColor: 'rgba(255,255,255,0.2)', color: '#fff', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 5, fontWeight: 'bold', fontSize: 14, minWidth: 60, textAlign: 'right' },
  summaryAmount: { color: '#fff', fontSize: 22, fontWeight: 'bold', marginVertical: 5 },
  progressBarBg: { height: 10, backgroundColor: 'rgba(255,255,255,0.3)', borderRadius: 5, overflow: 'hidden', marginVertical: 5 },
  progressBarFill: { height: '100%' },
  progressText: { color: '#e0e0e0', fontSize: 11, textAlign: 'right' },
  exportButton: { backgroundColor: '#17a2b8', padding: 12, borderRadius: 8, marginBottom: 15, alignItems: 'center' },
  exportButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#fff', padding: 15, borderRadius: 8, marginBottom: 10, alignItems: 'center' },
  itemName: { fontSize: 16, fontWeight: 'bold' },
  itemCategory: { color: '#777', fontSize: 12 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  itemPrice: { fontSize: 16, fontWeight: 'bold', marginRight: 5 },
  editBtn: { fontSize: 18, padding: 4 },
  deleteBtn: { fontSize: 18, padding: 4 },
});