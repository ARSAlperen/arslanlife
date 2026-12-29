// Rehber parçası ile harita noktası bağlantısı (ad eşleşmesiyle bulunamayanlar).
// "rehber parça kimliği=nokta anahtarı". Kimlik rehber sayfası değişirse tutmaz; o parça yine yalnız listede kalır.
export const BAG = {
  gta6: `
009591=illegal-operations-1b670a5e 01f3ab=cards-pounders-7a55e6f2 03053e=cards-pounders-16a28fbe 070cb0=race-challenges-a3db23cf
07f1f9=banks-95c0d869 096e64=cards-pounders-6d225159 0c0c2a=illegal-operations-9ed8c712 0f769e=race-challenges-d79354a9
0f8fcf=cards-pounders-84382b3a 1588ae=illegal-operations-49a74196 16c646=cards-corkers-e2ff4550 17233f=payday-loans-8947cdcc
205fbf=payday-loans-bec0adb1 221c41=cards-panic-2a0cd13e 236f23=payday-loans-73b6bead 243a81=payday-loans-a38dffbc
248a76=illegal-operations-97f0e865 250fde=cards-amhero-ab741f4c 2806fc=cards-amhero-ca98df46 28c2fc=payday-loans-47ff4c3a
2a6745=cards-eduni-2ae2d663 2ed145=race-challenges-9f12b97b 319747=cards-pounders-1bb51844 3415d8=cards-corkers-39c4fdbf
356039=illegal-operations-8c0278de 365915=cards-pounders-d8685e27 369aab=banks-8281a7a5 37711a=cards-corkers-8261767e
396f81=cards-amhero-a34dc702 39b5c8=illegal-operations-694769d2 3ca9f6=cards-panic-6ad58760 3cf34c=cards-corkers-17e90324
3d521a=race-challenges-c17458d4 3e9181=cards-pounders-5f7ba448 40751c=cards-pounders-44ff4a73 453b15=cards-panic-b3f89892
46f2f3=cards-pounders-0ca9de0a 47035c=cards-panic-fd9f32ac 4ab065=banks-9990c3b6 4c0116=banks-ebad63c5
4f5555=illegal-operations-383fe84e 4fad24=cards-pounders-bd6ee6c2 51626e=cards-panic-566a26b2 521ec2=cards-panic-d1c8c0f4
536d15=illegal-operations-4c0c38fd 547923=banks-7c4e6d30 548646=race-challenges-dc034533 55e555=banks-e5c5b2b5
564b6c=race-challenges-f5393361 56539e=cards-amhero-fde25374 573d7f=cards-corkers-307d13d7 5a7bd0=cards-panic-0bca6530
5d0b3b=meditations-6f218cd0 5f5805=illegal-operations-1832e5bd 63cc78=illegal-operations-d5b8401f 6443bb=cards-corkers-d172bdcf
64bef9=race-challenges-ace5eabe 656862=cards-corkers-63960ea7 6713cd=illegal-operations-1800495c 694813=cards-corkers-f6abdc54
6a7770=cards-pounders-73015464 6b1ac6=banks-30c7458c 6df7da=banks-3a63f575 6fd07e=cards-corkers-46fa7e59
730f75=cards-pounders-6be5469b 732f13=cards-amhero-df9a2bb7 75a830=cards-amhero-22653a3f 7650d8=cards-corkers-b32f96af
7b0399=cards-corkers-e19e5040 7e5eb8=cards-pounders-927b99d3 7f2081=banks-4269382a 805348=illegal-operations-e4ddeae1
81cdda=cards-panic-2c9e4da2 81fd95=illegal-operations-21f02439 827a33=cards-corkers-56bc8ffa 835ec3=illegal-operations-38db62ee
8456b8=cards-pounders-e74e5386 847760=cards-panic-8b3d5cad 860837=race-challenges-e7210d7b 897f25=cards-corkers-556182ec
8991c5=cards-corkers-29843984 8adf66=banks-c788f3eb 8cd1ea=race-challenges-5618e9a5 8db428=illegal-operations-1195c418
90533d=cards-panic-51026db9 91dfd0=cards-panic-be81bf22 9884fa=cards-panic-90bf9c5f 9de672=banks-b7916e5c
a19446=cards-panic-99c27bb8 a21c41=cards-pounders-d0abaaaf a24895=illegal-operations-7e11d303 a41602=banks-db248371
a4caae=illegal-operations-a919f5b7 a51651=payday-loans-ec3621b1 a8c4a0=cards-pounders-b819ca56 a91854=race-challenges-44aac482
ac6cb9=cards-corkers-c0cb96f3 b4dc84=illegal-operations-b2656a17 be419e=cards-panic-658bb983 be9b21=payday-loans-8b91491d
bf711a=cards-amhero-8b114e6b c02038=banks-56f225cb c09ad6=banks-97d69e02 c562e5=illegal-operations-424a5967
c58773=cards-panic-c20052c2 c84be1=race-challenges-813342bc cc4d65=cards-amhero-f429c382 cd1318=banks-61636255
cf5810=cards-corkers-15d44a27 db3439=cards-panic-7a16da98 dd6443=banks-dfaaf86e dde18a=race-challenges-54bb7c38
deb705=cards-corkers-549539ef e0a011=cards-pounders-8291bb75 e1fa2c=banks-250d47ee e34099=banks-0fe0d05e
e56c90=illegal-operations-f5c49f2b e92918=illegal-operations-d0da5771 ea0a52=illegal-operations-63496e39 ea6ab7=banks-03523498
eae1dc=race-challenges-d91b2811 ec7cf6=cards-pounders-f24482ee ee7510=illegal-operations-1f0c49a3 ee8578=illegal-operations-62ef2fc5
f16b04=illegal-operations-a346cebe f35b95=cards-amhero-de3cc5a9 f3b0b5=cards-amhero-9bf6592b f6ae19=cards-panic-50403535
f8b645=meditations-bcba828f f8beb6=cards-panic-914a266a f8f2d3=illegal-operations-3d4a3afd fa225b=banks-56e036dd
fc2dd2=cards-narcos-ce1e8f8d fcf2e8=illegal-operations-12511ea4 fd52e2=cards-corkers-d529f97b`
};
