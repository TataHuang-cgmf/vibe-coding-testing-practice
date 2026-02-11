import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Mock } from 'vitest';
import { LoginPage } from '../LoginPage';
import { useAuth } from '../../context/AuthContext';

// Mock useAuth
vi.mock('../../context/AuthContext', () => ({
    useAuth: vi.fn(),
}));

// Mock useNavigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

describe('LoginPage', () => {
    const mockLogin = vi.fn();
    const mockClearAuthExpiredMessage = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
        (useAuth as Mock).mockReturnValue({
            login: mockLogin,
            isAuthenticated: false,
            authExpiredMessage: null,
            clearAuthExpiredMessage: mockClearAuthExpiredMessage,
        });
    });

    describe('前端元素', () => {
        it('檢查登入頁面基本元素', () => {
            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            expect(screen.getByText('歡迎回來')).toBeDefined();
            expect(screen.getByLabelText('電子郵件')).toBeDefined();
            expect(screen.getByLabelText('密碼')).toBeDefined();
            expect(screen.getByRole('button', { name: '登入' })).toBeDefined();
        });
    });

    describe('驗證邏輯', () => {
        it('電子郵件格式驗證', () => {
            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            const emailInput = screen.getByLabelText('電子郵件');
            const submitButton = screen.getByRole('button', { name: '登入' });

            fireEvent.change(emailInput, { target: { value: 'invalid-email' } });
            fireEvent.click(submitButton);

            expect(screen.getByText('請輸入有效的 Email 格式')).toBeDefined();
        });

        it('密碼長度驗證', () => {
            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            const emailInput = screen.getByLabelText('電子郵件');
            const passwordInput = screen.getByLabelText('密碼');
            const submitButton = screen.getByRole('button', { name: '登入' });

            fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
            fireEvent.change(passwordInput, { target: { value: 'Short1' } });
            fireEvent.click(submitButton);

            expect(screen.getByText('密碼必須至少 8 個字元')).toBeDefined();
        });

        it('密碼複雜度驗證（缺少數字）', () => {
            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            const emailInput = screen.getByLabelText('電子郵件');
            const passwordInput = screen.getByLabelText('密碼');
            const submitButton = screen.getByRole('button', { name: '登入' });

            fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
            fireEvent.change(passwordInput, { target: { value: 'Password' } });
            fireEvent.click(submitButton);

            expect(screen.getByText('密碼必須包含英文字母和數字')).toBeDefined();
        });

        it('密碼複雜度驗證（缺少字母）', () => {
            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            const emailInput = screen.getByLabelText('電子郵件');
            const passwordInput = screen.getByLabelText('密碼');
            const submitButton = screen.getByRole('button', { name: '登入' });

            fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
            fireEvent.change(passwordInput, { target: { value: '12345678' } });
            fireEvent.click(submitButton);

            expect(screen.getByText('密碼必須包含英文字母和數字')).toBeDefined();
        });
    });

    describe('API 串接', () => {
        it('登入成功導向', async () => {
            mockLogin.mockResolvedValueOnce(undefined);

            const { rerender } = render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            const emailInput = screen.getByLabelText('電子郵件');
            const passwordInput = screen.getByLabelText('密碼');
            const submitButton = screen.getByRole('button', { name: '登入' });

            fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
            fireEvent.change(passwordInput, { target: { value: 'Password123' } });
            fireEvent.click(submitButton);

            await waitFor(() => {
                expect(mockLogin).toHaveBeenCalledWith('test@example.com', 'Password123');
            });

            (useAuth as Mock).mockReturnValue({
                login: mockLogin,
                isAuthenticated: true,
                authExpiredMessage: null,
                clearAuthExpiredMessage: mockClearAuthExpiredMessage,
            });

            rerender(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            await waitFor(() => {
                expect(mockNavigate).toHaveBeenCalledWith('/dashboard', { replace: true });
            });
        });

        it('登入失敗顯示錯誤訊息', async () => {
            const errorMessage = '帳號或密碼錯誤';
            mockLogin.mockRejectedValueOnce({
                response: {
                    data: { message: errorMessage }
                }
            });

            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            const emailInput = screen.getByLabelText('電子郵件');
            const passwordInput = screen.getByLabelText('密碼');
            const submitButton = screen.getByRole('button', { name: '登入' });

            fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
            fireEvent.change(passwordInput, { target: { value: 'Password123' } });
            fireEvent.click(submitButton);

            await waitFor(() => {
                expect(screen.getByText(errorMessage)).toBeDefined();
            });
        });

        it('授權過期訊息顯示檢查', async () => {
            const expiredMessage = '連線逾時，請重新登入';
            (useAuth as Mock).mockReturnValue({
                login: mockLogin,
                isAuthenticated: false,
                authExpiredMessage: expiredMessage,
                clearAuthExpiredMessage: mockClearAuthExpiredMessage,
            });

            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            expect(screen.getByText(expiredMessage)).toBeDefined();
            expect(mockClearAuthExpiredMessage).toHaveBeenCalled();
        });
    });

    describe('前端元素', () => {
        it('載入狀態檢查', async () => {
            (useAuth as Mock).mockReturnValue({
                login: mockLogin,
                isLoading: false,
                isAuthenticated: false,
                authExpiredMessage: null,
                clearAuthExpiredMessage: mockClearAuthExpiredMessage,
            });

            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            const emailInput = screen.getByLabelText('電子郵件');
            const passwordInput = screen.getByLabelText('密碼');
            const submitButton = screen.getByRole('button', { name: '登入' });

            fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
            fireEvent.change(passwordInput, { target: { value: 'Password123' } });

            mockLogin.mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 100)));

            fireEvent.click(submitButton);

            expect(screen.getByText('登入中...')).toBeDefined();
            expect(submitButton).toBeDisabled();
            expect(emailInput).toBeDisabled();
            expect(passwordInput).toBeDisabled();

            await waitFor(() => expect(submitButton).not.toBeDisabled());
        });
    });

    describe('路由導向', () => {
        it('已登入狀態自動導至 Dashboard', async () => {
            (useAuth as Mock).mockReturnValue({
                login: mockLogin,
                isAuthenticated: true,
                authExpiredMessage: null,
                clearAuthExpiredMessage: mockClearAuthExpiredMessage,
            });

            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            await waitFor(() => {
                expect(mockNavigate).toHaveBeenCalledWith('/dashboard', { replace: true });
            });
        });
    });
});
