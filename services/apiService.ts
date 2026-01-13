
import { Transaction, Category, User, Account, UserPreferences, TransactionType, TransactionStatus, Currency } from '../types.ts';

const API_BASE_URL = '/api';

const LOCAL_STORAGE_KEYS = {
  TRANSACTIONS: 'fs_mock_transactions',
  CATEGORIES: 'fs_mock_categories',
  ACCOUNTS: 'fs_mock_accounts',
  PREFERENCES: 'fs_mock_preferences',
  USERS: 'fs_mock_users'
};

const DEFAULT_PREFERENCES: UserPreferences = {
  currency: 'ARS',
  enableNotifications: true,
  notificationEmail: '',
  autoCalendar: true,
  publicUrl: '',
  smtpHost: '',
  smtpPort: 587,
  smtpUser: '',
  smtpPass: '',
  smtpSecure: false,
  telegramEnabled: false,
  telegramBotToken: '',
  telegramChatId: ''
};

const getLocal = (key: string, def: any = []) => {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : def;
  } catch { return def; }
};

const saveLocal = (key: string, data: any) => {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) { console.error("Error saving to localStorage", e); }
};

class ApiService {
  public isMockMode: boolean = false;
  private serverChecked: boolean = false;

  private async fetchAPI(endpoint: string, options: RequestInit = {}, silent: boolean = false) {
    const controller = new AbortController();
    const timeout = 2500;

    const fetchPromise = fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
      signal: controller.signal
    });

    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => {
        controller.abort();
        reject(new Error('TIMEOUT'));
      }, timeout)
    );

    try {
      const response = (await Promise.race([fetchPromise, timeoutPromise])) as Response;
      const contentType = response.headers.get('content-type');
      
      // Si el servidor está caído (503) o no existe la ruta (404), intentamos modo mock
      if (response.status === 503 || response.status === 404 || (contentType && contentType.includes('text/html'))) {
         this.isMockMode = true;
         this.serverChecked = true;
         throw new Error('MOCK_FALLBACK');
      }

      if (!response.ok) {
        this.isMockMode = false;
        this.serverChecked = true;
        const err = await response.json().catch(() => ({ error: `Error ${response.status}` }));
        throw new Error(err.error || `Error ${response.status}`);
      }
      
      this.isMockMode = false;
      this.serverChecked = true;
      return await response.json();
    } catch (error: any) {
      if (error.message === 'MOCK_FALLBACK' || error.name === 'AbortError' || error.message === 'TIMEOUT' || error.message.includes('Failed to fetch')) {
        this.isMockMode = true;
        this.serverChecked = true;
        if (!silent) console.warn("⚠️ Servidor no disponible. Modo Mock activado.");
      }
      throw error;
    }
  }

  async login(identifier: string, password: string): Promise<User | null> {
    try {
      const user = await this.fetchAPI('/login', { method: 'POST', body: JSON.stringify({ identifier, password }) });
      return user;
    } catch (e: any) {
      if (!this.isMockMode) throw e;
      const users = getLocal(LOCAL_STORAGE_KEYS.USERS, []);
      const user = users.find((u: any) => 
        (u.email.toLowerCase() === identifier.toLowerCase() || u.username.toLowerCase() === identifier.toLowerCase()) && 
        u.password === password
      );
      if (user) {
        if (user.isActive === false) throw new Error('Esta cuenta ha sido desactivada localmente.');
        return user;
      }
      if (identifier.toUpperCase() === 'ADMIN' && password.toUpperCase() === 'ADMIN') {
        return { id: 'admin-id', username: 'ADMIN', email: 'admin@mock.com', isAdmin: true, isActive: true };
      }
      return null;
    }
  }

  async getTransactions(userId: string): Promise<Transaction[]> {
    try {
      return await this.fetchAPI(`/transactions/${userId}`);
    } catch (e) {
      if (!this.isMockMode) throw e;
      return getLocal(LOCAL_STORAGE_KEYS.TRANSACTIONS).filter((t: any) => t.userId === userId || userId === 'admin-id');
    }
  }

  async saveTransaction(userId: string, tx: any): Promise<Transaction> {
    try {
      return await this.fetchAPI('/transactions', { method: 'POST', body: JSON.stringify({ ...tx, userId }) });
    } catch (e) {
      if (!this.isMockMode) throw e;
      const txs = getLocal(LOCAL_STORAGE_KEYS.TRANSACTIONS);
      const newTx = { ...tx, userId, id: Math.random().toString(36).substr(2, 9) };
      txs.unshift(newTx);
      saveLocal(LOCAL_STORAGE_KEYS.TRANSACTIONS, txs);
      return newTx;
    }
  }

  async updateTransaction(userId: string, id: string, data: any): Promise<void> {
    try {
      await this.fetchAPI(`/transactions/${userId}/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
    } catch (e) {
      if (!this.isMockMode) throw e;
      const txs = getLocal(LOCAL_STORAGE_KEYS.TRANSACTIONS).map((t: any) => t.id === id ? { ...t, ...data } : t);
      saveLocal(LOCAL_STORAGE_KEYS.TRANSACTIONS, txs);
    }
  }

  async updateTransactionStatus(userId: string, id: string, status: string): Promise<void> {
    try {
      await this.fetchAPI(`/transactions/${userId}/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
    } catch (e) {
      if (!this.isMockMode) throw e;
      const txs = getLocal(LOCAL_STORAGE_KEYS.TRANSACTIONS).map((t: any) => t.id === id ? { ...t, status } : t);
      saveLocal(LOCAL_STORAGE_KEYS.TRANSACTIONS, txs);
    }
  }

  async deleteTransaction(userId: string, id: string): Promise<void> {
    try {
      await this.fetchAPI(`/transactions/${userId}/${id}`, { method: 'DELETE' });
    } catch (e) {
      if (!this.isMockMode) throw e;
      const txs = getLocal(LOCAL_STORAGE_KEYS.TRANSACTIONS, []).filter((t: any) => t.id !== id);
      saveLocal(LOCAL_STORAGE_KEYS.TRANSACTIONS, txs);
    }
  }

  async getAccounts(userId: string): Promise<Account[]> {
    try {
      return await this.fetchAPI(`/accounts/${userId}`);
    } catch (e) {
      if (!this.isMockMode) throw e;
      const accs = getLocal(LOCAL_STORAGE_KEYS.ACCOUNTS, []);
      if (accs.length === 0) {
        const def = [{ id: 'mock-acc-1', userId, name: 'Billetera Local (Mock)', currency: Currency.ARS, initialBalance: 0 }];
        saveLocal(LOCAL_STORAGE_KEYS.ACCOUNTS, def);
        return def;
      }
      return accs.filter((a: any) => a.userId === userId || userId === 'admin-id');
    }
  }

  async saveAccount(userId: string, acc: any): Promise<Account> {
    try {
      return await this.fetchAPI('/accounts', { method: 'POST', body: JSON.stringify({ ...acc, userId }) });
    } catch (e) {
      if (!this.isMockMode) throw e;
      const accs = getLocal(LOCAL_STORAGE_KEYS.ACCOUNTS, []);
      const newAcc = { ...acc, userId, id: Math.random().toString(36).substr(2, 9) };
      accs.push(newAcc);
      saveLocal(LOCAL_STORAGE_KEYS.ACCOUNTS, accs);
      return newAcc;
    }
  }

  async updateAccount(userId: string, id: string, acc: any): Promise<void> {
    try {
      await this.fetchAPI(`/accounts/${userId}/${id}`, { method: 'PATCH', body: JSON.stringify(acc) });
    } catch (e) {
      if (!this.isMockMode) throw e;
      const accs = getLocal(LOCAL_STORAGE_KEYS.ACCOUNTS, []).map((a: any) => a.id === id ? { ...a, ...acc } : a);
      saveLocal(LOCAL_STORAGE_KEYS.ACCOUNTS, accs);
    }
  }

  async deleteAccount(userId: string, id: string): Promise<void> {
    try {
      await this.fetchAPI(`/accounts/${userId}/${id}`, { method: 'DELETE' });
    } catch (e) {
      if (!this.isMockMode) throw e;
      const accs = getLocal(LOCAL_STORAGE_KEYS.ACCOUNTS, []).filter((a: any) => a.id !== id);
      saveLocal(LOCAL_STORAGE_KEYS.ACCOUNTS, accs);
    }
  }

  async getCategories(userId: string): Promise<Category[]> {
    try {
      return await this.fetchAPI(`/categories/${userId}`);
    } catch (e) {
      if (!this.isMockMode) throw e;
      return getLocal(LOCAL_STORAGE_KEYS.CATEGORIES, []);
    }
  }

  async saveCategory(userId: string, cat: any): Promise<Category> {
    try {
      return await this.fetchAPI('/categories', { method: 'POST', body: JSON.stringify({ ...cat, userId }) });
    } catch (e) {
      if (!this.isMockMode) throw e;
      const cats = getLocal(LOCAL_STORAGE_KEYS.CATEGORIES, []);
      const newCat = { ...cat, userId, id: Math.random().toString(36).substr(2, 9) };
      cats.push(newCat);
      saveLocal(LOCAL_STORAGE_KEYS.CATEGORIES, cats);
      return newCat;
    }
  }

  async updateCategory(userId: string, id: string, cat: any): Promise<void> {
    try {
      await this.fetchAPI(`/categories/${userId}/${id}`, { method: 'PATCH', body: JSON.stringify(cat) });
    } catch (e) {
      if (!this.isMockMode) throw e;
      const cats = getLocal(LOCAL_STORAGE_KEYS.CATEGORIES, []).map((c: any) => c.id === id ? { ...c, ...cat } : c);
      saveLocal(LOCAL_STORAGE_KEYS.CATEGORIES, cats);
    }
  }

  async deleteCategory(userId: string, id: string): Promise<void> {
    try {
      await this.fetchAPI(`/categories/${userId}/${id}`, { method: 'DELETE' });
    } catch (e) {
      if (!this.isMockMode) throw e;
      const cats = getLocal(LOCAL_STORAGE_KEYS.CATEGORIES, []).filter((c: any) => c.id !== id);
      saveLocal(LOCAL_STORAGE_KEYS.CATEGORIES, cats);
    }
  }

  async getPreferences(userId: string): Promise<UserPreferences> {
    try {
      const prefs = await this.fetchAPI(`/preferences/${userId}`);
      return { ...DEFAULT_PREFERENCES, ...prefs };
    } catch (e) {
      if (!this.isMockMode) throw e;
      const stored = getLocal(LOCAL_STORAGE_KEYS.PREFERENCES, DEFAULT_PREFERENCES);
      return { ...DEFAULT_PREFERENCES, ...stored };
    }
  }

  async savePreferences(userId: string, prefs: UserPreferences): Promise<void> {
    try {
      await this.fetchAPI(`/preferences/${userId}`, { method: 'POST', body: JSON.stringify(prefs) });
    } catch (e) {
      if (!this.isMockMode) throw e;
      saveLocal(LOCAL_STORAGE_KEYS.PREFERENCES, prefs);
    }
  }

  async getSystemAdminStatus(): Promise<{ anyAdminActive: boolean, defaultAdminActive: boolean }> { 
    try {
      const res = await this.fetchAPI(`/system-admin-status`, {}, true);
      return {
        anyAdminActive: res.anyAdminActive === true || res.anyAdminActive === 1,
        defaultAdminActive: res.defaultAdminActive === true || res.defaultAdminActive === 1
      };
    } catch (err: any) {
      if (this.isMockMode) return { anyAdminActive: true, defaultAdminActive: true };
      return { anyAdminActive: false, defaultAdminActive: false }; 
    }
  }

  async getUsers(): Promise<User[]> { 
    try {
      return await this.fetchAPI('/users'); 
    } catch (e) {
      if (!this.isMockMode) throw e;
      return getLocal(LOCAL_STORAGE_KEYS.USERS, []);
    }
  }

  async register(username: string, email: string, password: string, isAdmin: boolean = false): Promise<User> { 
    try {
      return await this.fetchAPI('/register', { method: 'POST', body: JSON.stringify({ username, email, password, isAdmin }) }); 
    } catch (e) {
      if (!this.isMockMode) throw e;
      const users = getLocal(LOCAL_STORAGE_KEYS.USERS, []);
      const newUser = { id: Math.random().toString(36).substr(2, 9), username, email, password, isAdmin, isActive: true };
      users.push(newUser);
      saveLocal(LOCAL_STORAGE_KEYS.USERS, users);
      return newUser;
    }
  }

  async updateUser(userId: string, data: any): Promise<void> {
    try {
      await this.fetchAPI(`/users/${userId}`, { method: 'PATCH', body: JSON.stringify(data) });
    } catch (e) {
      if (!this.isMockMode) throw e;
      const users = getLocal(LOCAL_STORAGE_KEYS.USERS, []).map((u: any) => u.id === userId ? { ...u, ...data } : u);
      saveLocal(LOCAL_STORAGE_KEYS.USERS, users);
    }
  }

  async deleteUser(userId: string): Promise<void> {
    try {
      await this.fetchAPI(`/users/${userId}`, { method: 'DELETE' });
    } catch (e) {
      if (!this.isMockMode) throw e;
      const users = getLocal(LOCAL_STORAGE_KEYS.USERS, []).filter((u: any) => u.id !== userId);
      saveLocal(LOCAL_STORAGE_KEYS.USERS, users);
    }
  }

  async testTelegram(userId: string, token: string, chatId: string): Promise<any> {
    try {
      return await this.fetchAPI(`/notifications/test-telegram`, { method: 'POST', body: JSON.stringify({ userId, token, chatId }) });
    } catch (e) {
      if (!this.isMockMode) throw e;
      return { message: "Simulación: Telegram configurado (Mock)." };
    }
  }

  async testSmtp(userId: string, smtpConfig: any): Promise<any> {
    try {
      return await this.fetchAPI(`/notifications/test-smtp`, { method: 'POST', body: JSON.stringify({ userId, ...smtpConfig }) });
    } catch (e) {
      if (!this.isMockMode) throw e;
      return { message: "Simulación: SMTP configurado (Mock)." };
    }
  }
}

export const api = new ApiService();
