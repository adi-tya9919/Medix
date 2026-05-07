import { useMemo } from 'react';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, Tooltip, Legend, Filler } from 'chart.js';
import { Line, Doughnut, Bar } from 'react-chartjs-2';
import { FiActivity, FiPieChart, FiTrendingUp, FiHeart } from 'react-icons/fi';
import { useTranslation } from '../lib/i18n';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, Tooltip, Legend, Filler);

// Set default chart options for premium look
ChartJS.defaults.font.family = "'Outfit', 'Inter', sans-serif";
ChartJS.defaults.color = '#64748b';

export default function HealthGraphs({ healthSummary, records = [] }) {
    const { t } = useTranslation();

    // Risk Level Trend Data
    const riskTrendData = useMemo(() => {
        const riskHistory = healthSummary?.riskHistory || [];
        const sorted = [...riskHistory].sort((a, b) => new Date(a.date) - new Date(b.date));
        const riskMap = { GREEN: 1, YELLOW: 2, RED: 3 };

        return {
            labels: sorted.map(r => new Date(r.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })),
            datasets: [{
                label: 'Risk Level',
                data: sorted.map(r => riskMap[r.level] || 1),
                borderColor: '#6366f1',
                backgroundColor: 'rgba(99, 102, 241, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.4,
                pointBackgroundColor: sorted.map(r =>
                    r.level === 'RED' ? '#ef4444' : r.level === 'YELLOW' ? '#f59e0b' : '#10b981'
                ),
                pointBorderColor: '#fff',
                pointBorderWidth: 2,
                pointRadius: 6,
                pointHoverRadius: 8,
            }],
        };
    }, [healthSummary]);

    // Records by Type Chart
    const recordsByTypeData = useMemo(() => {
        const typeCounts = {};
        records.forEach(r => {
            const type = r.documentType || 'other';
            typeCounts[type] = (typeCounts[type] || 0) + 1;
        });

        const typeLabels = {
            'lab-report': 'Lab Reports',
            'prescription': 'Prescriptions',
            'discharge-summary': 'Discharge',
            'imaging': 'Imaging',
            'consultation': 'Consultation',
            'other': 'Other',
        };

        return {
            labels: Object.keys(typeCounts).map(k => typeLabels[k] || k),
            datasets: [{
                data: Object.values(typeCounts),
                backgroundColor: [
                    'rgba(99, 102, 241, 0.8)',
                    'rgba(139, 92, 246, 0.8)',
                    'rgba(236, 72, 153, 0.8)',
                    'rgba(14, 165, 233, 0.8)',
                    'rgba(16, 185, 129, 0.8)',
                    'rgba(245, 158, 11, 0.8)',
                ],
                borderColor: '#fff',
                borderWidth: 3,
                hoverOffset: 8,
            }],
        };
    }, [records]);

    // Monthly Upload Frequency
    const uploadFrequencyData = useMemo(() => {
        const monthCounts = {};
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

        // Initialize last 6 months
        const now = new Date();
        for (let i = 5; i >= 0; i--) {
            const d = new Date(now);
            d.setMonth(d.getMonth() - i);
            const key = `${months[d.getMonth()]} ${d.getFullYear().toString().slice(-2)}`;
            monthCounts[key] = 0;
        }

        records.forEach(r => {
            const d = new Date(r.uploadDate);
            const key = `${months[d.getMonth()]} ${d.getFullYear().toString().slice(-2)}`;
            if (monthCounts[key] !== undefined) {
                monthCounts[key]++;
            }
        });

        return {
            labels: Object.keys(monthCounts),
            datasets: [{
                label: 'Records Uploaded',
                data: Object.values(monthCounts),
                backgroundColor: 'rgba(99, 102, 241, 0.7)',
                borderRadius: 8,
                borderSkipped: false,
                barThickness: 32,
                hoverBackgroundColor: 'rgba(99, 102, 241, 0.9)',
            }],
        };
    }, [records]);

    // Conditions/Allergies summary
    const conditionsSummary = useMemo(() => {
        return {
            allergies: healthSummary?.allergies?.length || 0,
            conditions: healthSummary?.chronicConditions?.length || 0,
            medications: healthSummary?.currentMedications?.length || 0,
            riskFactors: healthSummary?.riskFactors?.length || 0,
        };
    }, [healthSummary]);

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: '#1e1b4b',
                titleFont: { size: 13, weight: 'bold' },
                bodyFont: { size: 12 },
                padding: 12,
                borderColor: 'rgba(99, 102, 241, 0.3)',
                borderWidth: 1,
                cornerRadius: 12,
            },
        },
    };

    const lineOptions = {
        ...chartOptions,
        scales: {
            y: {
                min: 0,
                max: 4,
                ticks: {
                    stepSize: 1,
                    callback: (val) => ['', 'Low', 'Medium', 'High', ''][val] || '',
                    font: { size: 11 },
                },
                grid: { color: 'rgba(0,0,0,0.04)' },
            },
            x: {
                ticks: { font: { size: 11 } },
                grid: { display: false },
            },
        },
    };

    const barOptions = {
        ...chartOptions,
        scales: {
            y: {
                beginAtZero: true,
                ticks: { stepSize: 1, font: { size: 11 } },
                grid: { color: 'rgba(0,0,0,0.04)' },
            },
            x: {
                ticks: { font: { size: 11 } },
                grid: { display: false },
            },
        },
    };

    const doughnutOptions = {
        ...chartOptions,
        cutout: '65%',
        plugins: {
            ...chartOptions.plugins,
            legend: {
                display: true,
                position: 'bottom',
                labels: {
                    padding: 16,
                    usePointStyle: true,
                    pointStyle: 'circle',
                    font: { size: 11, weight: '500' },
                },
            },
        },
    };

    const hasData = records.length > 0;

    if (!hasData) {
        return (
            <div className="card text-center py-12">
                <FiActivity className="text-5xl text-slate-300 mx-auto mb-4" />
                <h3 className="text-xl font-bold text-slate-700 mb-2">{t('healthOverview')}</h3>
                <p className="text-slate-500">Upload medical records to see your health analytics</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Stats Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="stat-card">
                    <div className="stat-icon bg-red-50 text-red-500">
                        <FiHeart />
                    </div>
                    <div>
                        <p className="text-2xl font-bold text-slate-800">{conditionsSummary.allergies}</p>
                        <p className="text-xs text-slate-500 font-medium">Allergies</p>
                    </div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon bg-amber-50 text-amber-500">
                        <FiActivity />
                    </div>
                    <div>
                        <p className="text-2xl font-bold text-slate-800">{conditionsSummary.conditions}</p>
                        <p className="text-xs text-slate-500 font-medium">Conditions</p>
                    </div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon bg-blue-50 text-blue-500">
                        <FiPieChart />
                    </div>
                    <div>
                        <p className="text-2xl font-bold text-slate-800">{conditionsSummary.medications}</p>
                        <p className="text-xs text-slate-500 font-medium">Medications</p>
                    </div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon bg-purple-50 text-purple-500">
                        <FiTrendingUp />
                    </div>
                    <div>
                        <p className="text-2xl font-bold text-slate-800">{conditionsSummary.riskFactors}</p>
                        <p className="text-xs text-slate-500 font-medium">Risk Factors</p>
                    </div>
                </div>
            </div>

            {/* Charts Grid */}
            <div className="grid lg:grid-cols-2 gap-6">
                {/* Risk Trend */}
                <div className="card">
                    <div className="card-header">
                        <h3 className="text-lg font-bold flex items-center gap-2 text-slate-800">
                            <FiTrendingUp className="text-indigo-500" />
                            {t('riskTrend')}
                        </h3>
                    </div>
                    <div className="chart-container">
                        {riskTrendData.labels.length > 0 ? (
                            <Line data={riskTrendData} options={lineOptions} />
                        ) : (
                            <div className="flex items-center justify-center h-full text-slate-400 text-sm">
                                Not enough data for trend
                            </div>
                        )}
                    </div>
                </div>

                {/* Records by Type */}
                <div className="card">
                    <div className="card-header">
                        <h3 className="text-lg font-bold flex items-center gap-2 text-slate-800">
                            <FiPieChart className="text-purple-500" />
                            {t('recordsByType')}
                        </h3>
                    </div>
                    <div className="chart-container">
                        {recordsByTypeData.labels.length > 0 ? (
                            <Doughnut data={recordsByTypeData} options={doughnutOptions} />
                        ) : (
                            <div className="flex items-center justify-center h-full text-slate-400 text-sm">
                                No data yet
                            </div>
                        )}
                    </div>
                </div>

                {/* Upload Frequency */}
                <div className="card lg:col-span-2">
                    <div className="card-header">
                        <h3 className="text-lg font-bold flex items-center gap-2 text-slate-800">
                            <FiActivity className="text-emerald-500" />
                            Upload Activity (Last 6 Months)
                        </h3>
                    </div>
                    <div className="chart-container">
                        <Bar data={uploadFrequencyData} options={barOptions} />
                    </div>
                </div>
            </div>
        </div>
    );
}
