const axios = require('axios');

// BSCScan API (免费版)
const BSCSCAN_API_KEY = process.env.BSCSCAN_API_KEY || 'YourApiKeyToken';
const BSCSCAN_API = 'https://api.bscscan.com/api';

// DeBank API (无需API Key)
const DEBANK_API = 'https://api.debank.com';

// 延迟函数
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// 获取钱包BNB余额
async function getBNBBalance(address) {
  try {
    const response = await axios.get(`${BSCSCAN_API}?module=account&action=balance&address=${address}&tag=latest&apikey=${BSCSCAN_API_KEY}`, {
      timeout: 10000
    });
    
    if (response.data.status === '1') {
      // 从wei转换为BNB
      const balanceWei = response.data.result;
      return parseFloat(balanceWei) / 1e18;
    }
    return 0;
  } catch (error) {
    console.error('获取余额失败:', error.message);
    return 0;
  }
}

// 获取最近交易
async function getRecentTransactions(address, limit = 20) {
  try {
    const response = await axios.get(`${BSCSCAN_API}?module=account&action=txlist&address=${address}&startblock=0&endblock=99999999&page=1&offset=${limit}&sort=desc&apikey=${BSCSCAN_API_KEY}`, {
      timeout: 15000
    });
    
    if (response.data.status === '1') {
      return response.data.result;
    }
    return [];
  } catch (error) {
    console.error('获取交易失败:', error.message);
    return [];
  }
}

// 分析交易模式
function analyzeTransactionPattern(transactions, walletAddress) {
  let buyCount = 0;
  let sellCount = 0;
  let totalIn = 0;
  let totalOut = 0;
  
  const walletLower = walletAddress.toLowerCase();
  
  for (const tx of transactions.slice(0, 10)) {
    const value = parseFloat(tx.value) / 1e18;
    const isIncoming = tx.to.toLowerCase() === walletLower;
    const isOutgoing = tx.from.toLowerCase() === walletLower;
    
    if (isIncoming && value > 0) {
      buyCount++;
      totalIn += value;
    } else if (isOutgoing && value > 0) {
      sellCount++;
      totalOut += value;
    }
  }
  
  return {
    buyCount,
    sellCount,
    totalIn,
    totalOut,
    netFlow: totalIn - totalOut
  };
}

// 获取DeBank钱包数据
async function getDeBankData(address) {
  try {
    // 获取用户投资组合
    const portfolioResponse = await axios.get(`${DEBANK_API}/portfolio/project_list?id=${address}`, {
      timeout: 10000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    
    return portfolioResponse.data || {};
  } catch (error) {
    return {};
  }
}

// 主分析函数
async function analyzeWallet(address) {
  console.log(`🐋 正在分析钱包: ${address}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('');
  
  // 获取BNB余额
  const bnbBalance = await getBNBBalance(address);
  console.log(`💰 BNB余额: ${bnbBalance.toFixed(4)} BNB`);
  
  // 简单估算美元价值 (使用固定价格 ~$300/BNB)
  const usdValue = bnbBalance * 300;
  console.log(`   约 $${usdValue.toFixed(2)} USD`);
  console.log('');
  
  // 获取最近交易
  console.log('📈 正在获取最近交易...');
  const transactions = await getRecentTransactions(address, 20);
  
  if (transactions.length === 0) {
    console.log('⚠️ 没有找到交易记录');
  } else {
    console.log(`   找到 ${transactions.length} 笔最近交易`);
    
    // 分析交易模式
    const pattern = analyzeTransactionPattern(transactions, address);
    
    console.log('');
    console.log('🔄 交易分析 (最近10笔):');
    console.log(`   入账: ${pattern.buyCount} 笔 (共 ${pattern.totalIn.toFixed(4)} BNB)`);
    console.log(`   出账: ${pattern.sellCount} 笔 (共 ${pattern.totalOut.toFixed(4)} BNB)`);
    
    const netFlowStr = pattern.netFlow >= 0 ? `+${pattern.netFlow.toFixed(4)}` : pattern.netFlow.toFixed(4);
    const flowEmoji = pattern.netFlow >= 0 ? '🟢' : '🔴';
    console.log(`   净流量: ${flowEmoji} ${netFlowStr} BNB`);
    
    // 标签分类
    console.log('');
    console.log('🏷️  钱包标签:');
    
    const tags = [];
    
    if (bnbBalance > 10) {
      tags.push('🐋 鲸鱼 (>10 BNB)');
    } else if (bnbBalance > 1) {
      tags.push('🐬 大鱼 (>1 BNB)');
    } else if (bnbBalance > 0.1) {
      tags.push('🐟 小鱼');
    } else {
      tags.push('🦐 虾米');
    }
    
    if (transactions.length > 50) {
      tags.push('🔥 高频交易者');
    } else if (transactions.length > 10) {
      tags.push('📊 活跃交易者');
    } else {
      tags.push('💤 低频交易者');
    }
    
    if (pattern.netFlow > 1) {
      tags.push('💰 净流入');
    } else if (pattern.netFlow < -1) {
      tags.push('📉 净流出');
    }
    
    tags.forEach(tag => console.log(`   • ${tag}`));
  }
  
  // 获取DeBank数据
  console.log('');
  console.log('🌐 正在获取链上投资组合...');
  const debankData = await getDeBankData(address);
  
  if (debankData.data && debankData.data.length > 0) {
    console.log(`   发现 ${debankData.data.length} 个协议交互`);
  } else {
    console.log('   暂无投资组合数据');
  }
  
  console.log('');
  console.log('✅ 分析完成!');
  console.log('');
  console.log('💡 提示: 这个数据是基础的。更详细的分析需要接入更多API。');
  
  return {
    address,
    bnbBalance,
    usdValue,
    transactionCount: transactions.length,
    tags: []
  };
}

// 主程序
async function main() {
  const walletAddress = process.argv[2];
  
  if (!walletAddress) {
    console.log('🐋 BSC Wallet Analyzer v1.0');
    console.log('');
    console.log('用法: node index.js <钱包地址>');
    console.log('');
    console.log('示例:');
    console.log('  node index.js 0x36D932001f00C95863c4b69dDE83E32A52292FEA');
    console.log('');
    console.log('功能:');
    console.log('  • 查看BNB余额');
    console.log('  • 分析最近交易');
    console.log('  • 识别钱包类型');
    console.log('');
    process.exit(0);
  }
  
  // 验证地址格式
  if (!walletAddress.match(/^0x[a-fA-F0-9]{40}$/)) {
    console.log('❌ 无效的BSC地址格式');
    process.exit(1);
  }
  
  await analyzeWallet(walletAddress);
}

if (require.main === module) {
  main();
}

module.exports = { analyzeWallet, getBNBBalance, getRecentTransactions };
