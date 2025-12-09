const calculateInsurancePrice = (region, carType, duration, insuranceType) => {
  const isToshkent = region === 'Toshkent shahri' || region === 'Toshkent viloyati';

  // Maxsus texnika - 1 yillik 48,000 so'm
  if (carType === 'maxsus') {
    return 48000;
  }

  // Toshkent shahri va viloyati
  if (isToshkent) {
    const prices = {
      yengil: {
        '20kun': 33600,
        '6oy': 117600,
        '1yil': 168000
      },
      yuk: {
        '20kun': 50000,
        '6oy': 150000,
        '1yil': 201600  // Fixed price for cargo vehicles in Tashkent
      }
    };
    return prices[carType]?.[duration] || 0;
  }

  // Boshqa viloyatlar - Cheklangan (5 nafargacha)
  if (insuranceType === 'cheklangan') {
    const prices = {
      yengil: {
        '20kun': 8000,
        '6oy': 28000,
        '1yil': 40000
      },
      yuk: {
        '20kun': 9600,
        '6oy': 33600,
        '1yil': 48000
      }
    };
    return prices[carType]?.[duration] || 0;
  }

  // Boshqa viloyatlar - Cheklanmagan
  if (insuranceType === 'cheklanmagan') {
    const prices = {
      yengil: {
        '20kun': 24000,
        '6oy': 84000,
        '1yil': 120000
      },
      yuk: {
        '20kun': 28800,
        '6oy': 100800,
        '1yil': 144000
      }
    };
    return prices[carType]?.[duration] || 0;
  }

  return 0;
};

module.exports = { calculateInsurancePrice };
