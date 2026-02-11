import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DashboardPage } from '../DashboardPage';
import { useAuth } from '../../context/AuthContext';
import { productApi } from '../../api/productApi';

// Mock useAuth
vi.mock('../../context/AuthContext', () => ({
    useAuth: vi.fn(),
}));

// Mock productApi
vi.mock('../../api/productApi', () => ({
    productApi: {
        getProducts: vi.fn(),
    },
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

describe('DashboardPage', () => {
    const mockLogout = vi.fn();
    const mockUser = {
        id: 1,
        username: 'testuser',
        email: 'test@example.com',
        role: 'user',
    };

    const mockProducts = [
        { id: 1, name: 'Product 1', price: 100, description: 'Description 1' },
        { id: 2, name: 'Product 2', price: 200, description: 'Description 2' },
    ];

    beforeEach(() => {
        vi.clearAllMocks();
        (useAuth as any).mockReturnValue({
            user: mockUser,
            logout: mockLogout,
        });
        (productApi.getProducts as any).mockResolvedValue(mockProducts);
    });

    describe('前端元素', () => {
        it('檢查儀表板基本元素', async () => {
            render(
                <MemoryRouter>
                    <DashboardPage />
                </MemoryRouter>
            );

            expect(screen.getByText('儀表板')).toBeDefined();
            expect(screen.getByText(/Welcome, testuser/i)).toBeDefined();
            expect(screen.getByText('一般用戶')).toBeDefined();

            await waitFor(() => {
                expect(screen.getByText('Product 1')).toBeDefined();
            });
        });

        it('載入狀態檢查', async () => {
            let resolveApi: any;
            const promise = new Promise((resolve) => {
                resolveApi = resolve;
            });
            (productApi.getProducts as any).mockReturnValue(promise);

            render(
                <MemoryRouter>
                    <DashboardPage />
                </MemoryRouter>
            );

            expect(screen.getByText('載入商品中...')).toBeDefined();

            resolveApi(mockProducts);
            await waitFor(() => {
                expect(screen.queryByText('載入商品中...')).toBeNull();
            });
        });
    });

    describe('權限控管', () => {
        it('管理員權限檢查', async () => {
            (useAuth as any).mockReturnValue({
                user: { ...mockUser, role: 'admin' },
                logout: mockLogout,
            });

            render(
                <MemoryRouter>
                    <DashboardPage />
                </MemoryRouter>
            );

            expect(screen.getByText('🛠️ 管理後台')).toBeDefined();
            expect(screen.getByText('管理員')).toBeDefined();
        });

        it('一般用戶權限檢查', async () => {
            (useAuth as any).mockReturnValue({
                user: { ...mockUser, role: 'user' },
                logout: mockLogout,
            });

            render(
                <MemoryRouter>
                    <DashboardPage />
                </MemoryRouter>
            );

            expect(screen.queryByText('🛠️ 管理後台')).toBeNull();
            expect(screen.getByText('一般用戶')).toBeDefined();
        });
    });

    describe('API 串接', () => {
        it('商品列表載入成功', async () => {
            render(
                <MemoryRouter>
                    <DashboardPage />
                </MemoryRouter>
            );

            await waitFor(() => {
                expect(screen.getByText('Product 1')).toBeDefined();
                expect(screen.getByText('Description 1')).toBeDefined();
                expect(screen.getByText('NT$ 100')).toBeDefined();
                expect(screen.getByText('Product 2')).toBeDefined();
            });
        });

        it('商品列表載入失敗', async () => {
            const errorMessage = '伺服器錯誤';
            (productApi.getProducts as any).mockRejectedValueOnce({
                response: {
                    data: { message: errorMessage }
                }
            });

            render(
                <MemoryRouter>
                    <DashboardPage />
                </MemoryRouter>
            );

            await waitFor(() => {
                expect(screen.getByText(errorMessage)).toBeDefined();
            });
        });
    });

    describe('功能邏輯', () => {
        it('登出功能測試', async () => {
            render(
                <MemoryRouter>
                    <DashboardPage />
                </MemoryRouter>
            );

            // 先等待商品列表載入完成，避免背景更新造成 act() 警告
            await waitFor(() => {
                expect(screen.getByText('Product 1')).toBeDefined();
            });

            const logoutButton = screen.getByRole('button', { name: '登出' });
            fireEvent.click(logoutButton);

            expect(mockLogout).toHaveBeenCalled();
            expect(mockNavigate).toHaveBeenCalledWith('/login', { replace: true, state: null });
        });
    });
});
